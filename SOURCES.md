# Source atlas

What we may ship, what we may only cite, and where the texts live. Every
conclusion here was checked against publication and death dates; where a
status is genuinely unresolved it says so rather than guessing.

## The governing rule

Ancient Chinese originals are free. Modern translations of them usually are
not. The two are separate works, and conflating them is the most common
licensing failure in I Ching software.

The sharpest case: **Wilhelm's 1924 German is public domain** (EU since 2001,
US since 2020 — the URAA restores only the remainder of a 95-year term, which
for a 1924 work expired in 2019). **Cary Baynes's 1950 English translation of
it is a separately copyrighted derivative**, protected to roughly 2045, and the
1967 third edition to 2062. Jung's foreword is protected again separately.

## Shipping now

| Source | Lens | License | Coverage |
|---|---|---|---|
| **Legge, SBE XVI, 2nd ed. 1899** | confucian | public domain, via an Unlicense edition | 64 judgments, 64 great images, 72 Tuan passages, 384 line statements, 1,108 of Legge's own notes |
| **Ouyi Zhixu, 周易禪解 (c. 1640)** | buddhist | Chinese original public domain; English is our own translation | 64/64 hexagrams, 435 passages; line commentary separated for only 20 |
| **焦氏易林 Jiaoshi Yilin (1st c.)** | transformation | public domain, from Wikisource 四部叢刊本 | 4,033 of 4,096 hexagram pairs, 97% of verses distinct |

The Yilin needed three corrections the source does not announce. It spells a
dozen hexagrams with variant graphs (剥 for 剝, 頥 for 頤, 离 for 離, 兊 for 兌,
𢘆 for 恆). Its destination order is not dependable — one section lists 离 before
坎, another after — so entries are matched by name against what has not yet been
seen, not by scanning King Wen order. And **two hexagram glyphs in the source
are simply wrong**: juan 10 prints hexagram 48's glyph where 39 belongs, juan 11
prints hexagram 1's where 43 belongs. Hosts run in strict King Wen order four to
a juan, so the sequence overrides the glyph and the importer logs the
discrepancy.

Note also: scholarship says only ~1,500 of the 4,096 verses are unique. Measured
by exact string match, 97% are distinct — so that figure must refer to partial
and formulaic overlap, not identical text. Entries that do repeat verbatim are
marked `duplicated` rather than hidden.

Legge is the **only complete public-domain English Yijing that includes the Ten
Wings**. There is no second one. Everything else worth having is in copyright.

## Identified, not yet ingested

- **The Chinese core text and Ten Wings**, from Wikisource (73 subpages, all
  wings present). Note its own `{{Textquality|50%}}` proofreading warning.
- **劉一明 Liu Yiming, 周易闡真** (1798) — the Taoist alchemical lens. Chinese
  public domain worldwide; complete on Wikisource at `周易闡真` (`/0` carries the
  prefaces and all 24 diagrams, `/1`–`/4` the hexagrams). Cleary's *The Taoist
  I Ching* (1986) is copyright to 2091 — recommend it, quote nothing.
  Liu states the app's own organising principle outright: 「雖是六十四卦，
  總是十二卦統之」 — *though there are sixty-four hexagrams, the twelve govern
  them all* — and lists them in the 復→乾→姤→坤 order already implemented.
- **周易參同契 Cantong qi** — the source of the whole alchemical apparatus, and
  of the najia lunar scheme now in `structure.ts`. Chinese public domain
  (Wikisource, 35 chapters; Kanripo carries the Daozang recensions as git
  repos, CC BY-SA). No pre-1929 or open-licensed English exists: Wu & Davis
  (*Isis*, 1932) is the only candidate and its renewal status is unverified —
  it enters the public domain in 2028 at the latest, and is interpretively
  dated anyway.

## Licensing note on the Chan commentary

Ouyi's 周易禪解 is a Ming text and its Chinese is public domain, but the two
digital editions carry different terms:

- **ctext.org** — where the bulk of our Chinese came from, via the user's own
  earlier scrape. ctext's terms prohibit automated bulk download. We do not
  re-scrape it; the existing extract is reused and the site is linked, not
  crawled.
- **CBETA** (`J20nB096`) — used only to repair four hexagrams (46, 49, 50, 51)
  whose text the earlier scrape had lost. Its header states: *"Available for
  non-commercial use when distributed with this header intact."* CBETA claims
  its own editorial layer, specifically the modern punctuation. That is fine
  for a personal study app. **If this ever ships commercially, this material
  must be re-sourced or re-punctuated from an unpunctuated witness** — the
  1600s text itself is free regardless.

## Cite, never reproduce

Wilhelm/Baynes; Cleary (both the Buddhist and Taoist I Ching); Blofeld; Lynn's
Wang Bi; Harrington's Cheng Yi; Adler's Zhu Xi; Rutt; Shaughnessy; Gait's
Yilin. Also **Z. D. Sung** (1934/35) — widely reprinted as if free, but as a
foreign work it was URAA-restored and runs to 2029/2030.

## Datasets to avoid

Most "open" I Ching JSON is Wilhelm/Baynes relicensed by people without the
right to do it. GitHub code search returns 115 files containing the phrase
"furthers one to cross the great water." A 5,000-star CC0 corpus ships
Ritsema/Karcher names. A permissive repo license never cures upstream
infringement.

**Fingerprint:** names reading *The Creative / The Receptive / Difficulty at
the Beginning / Youthful Folly*, or the phrases *"works sublime success,"
"Perseverance furthers," "No blame"* → presume Wilhelm/Baynes. Legge instead
romanises (*Khien, Khwăn, Kun, Măng*) and writes "it will be advantageous to
cross the great stream."

This project's own hexagram names were the Wilhelm/Baynes set until they were
replaced with plain-sense renderings of the Chinese.

## Uncopyrightable — use freely from anywhere

The King Wen sequence, the 6-bit mappings, trigram composition, nuclear /
inverse / complement relations, the eight houses, the sovereign cycle, Unicode
U+4DC0–U+4DFF, pinyin, hanzi. These are facts about a 3,000-year-old structure.
Everything in `src/data/structure.ts` is computed from them.

## Ingestion policy

Take Chinese from **Wikisource via the MediaWiki API** — public domain text,
clean structure, no ToS friction. **Do not scrape ctext.org**: its terms
prohibit automated bulk download and it auto-bans; link to it instead, for
readers who want the scholarly apparatus and scanned originals. **Kanripo**
(git repos of the Daoist canon) is CC BY-SA — attribute, and share-alike any
corpus derived from it.

Because every Chinese source we need is public domain, **writing our own
English is both the cleanest and the best option**. It also lets the technical
vocabulary stay consistent across commentators — 先天/後天, 真陽, 火候,
進陽火/運陰符, 取坎填離 — which no existing English edition manages.

## An open opportunity

Nobody has ever made a fresh English translation from Wilhelm's now-free 1924
German. It is entirely lawful, and it would be the only modern openly-licensed
English Yijing in existence.
