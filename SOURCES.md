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

Legge is the **only complete public-domain English Yijing that includes the Ten
Wings**. There is no second one. Everything else worth having is in copyright.

## Identified, not yet ingested

- **焦氏易林 Jiaoshi Yilin** (Western Han / Xin, 1st c. BCE–1st c. CE). A verse
  for *every* one of the 4,096 hexagram-to-hexagram transformations, including
  self-transitions. This is the classical text shaped most like this app.
  Complete and public domain on Wikisource as 焦氏易林 (四部叢刊本), 16 juan,
  fetch verified. Caveat to surface in the UI: transmission damage means only
  roughly 1,500 of the 4,096 verses are unique — expect duplicates, and say so.
  Authorship traditionally 焦延壽 but the work is absent from the Han shu
  bibliography; 崔篆 (fl. 9–23 CE) is the better candidate. Attribute cautiously.
- **The Chinese core text and Ten Wings**, from Wikisource (73 subpages, all
  wings present). Note its own `{{Textquality|50%}}` proofreading warning.
- **劉一明, 周易闡真** (Taoist alchemical lens) — Chinese original public domain.
  Cleary's English is not.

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

## An open opportunity

Nobody has ever made a fresh English translation from Wilhelm's now-free 1924
German. It is entirely lawful, and it would be the only modern openly-licensed
English Yijing in existence.
