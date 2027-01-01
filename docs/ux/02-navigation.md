# Navigation and screen map

## Model

Five primary destinations, the same on every device. Secondary screens live one level down.

| Primary destination | Route | Mobile tab label | Why it is primary |
| --- | --- | --- | --- |
| Áttekintés (Overview) | `/` | Áttekintés | Daily entry point: fresh readings, new insights, what is due |
| Dokumentumok | `/documents` | Leletek | Upload and find documents, the core data source |
| Konzultáció | `/consult` | Konzílium | The multi-agent feature; centre tab on mobile |
| Mérések | `/measurements` | Mérések | Device data |
| Labortrendek | `/labs` | Labor | Lab values over time |

Secondary: Keresés `/search`, Észrevételek `/insights`, Idővonal `/timeline`, Tünetnapló `/symptoms`, Emlékeztetők `/reminders`, Vizit-felkészítő `/visit`, Fotónapló `/photos`, Rehabilitáció `/rehab`, Eszközök `/devices`, Profil `/profile`, Megosztás `/shares`, Beállítások `/settings`. Sürgősségi kártya `/emergency-card` opens from Profil.

## Layout by container width

The app shell switches on the width of the app container (CSS container queries), not the viewport, so the same rules work inside the Capacitor shell and in an embedded preview.

| Container width | Navigation | Search | Overlays |
| --- | --- | --- | --- |
| < 900 px | Top bar (screen title, search icon, "More" menu) + bottom tab bar, 64 px, five tabs | Icon opens search | Bottom sheets, max 88% height |
| ≥ 900 px | Left sidebar, 248 px: primary group, then secondary group | Field in the top bar, always visible | Right drawer, 520 px |
| ≥ 1000 px | As above; detail screens get a second column (document viewer + data, chat + side panel, analyte list + chart) | | |

## Screen map

```mermaid
flowchart TD
  O[Overview] --> D[Documents]
  O --> C[Consult]
  O --> M[Measurements]
  O --> L[Lab trends]
  D --> DD[Document detail]
  DD -->|Ask about this| C
  DD -->|lab value| L
  L -->|source tab| DD
  L -->|Ask the lab analyst| C
  C -->|citation tab| CD[Citation drawer]
  CD --> DD
  C -->|measurement tab| M
  O -->|insight| L
  M --> AM[Add reading sheet]
  subgraph Secondary
    S[Search] --> DD
    T[Timeline]
    P[Photo diary]
    I[Insights] --> L
    SY[Symptom diary]
    R[Reminders]
    V[Visit summary]
    RH[Rehabilitation] --> R
    DV[Devices]
    PR[Profile]
    ST[Settings]
  end
```

## Depth from the overview

| Task | Taps / clicks from Overview |
| --- | --- |
| Ask a question | 1 (field on Overview) |
| Open a recent document | 1 |
| See the weight chart | 1 (metric tile) |
| See a lab trend | 1 (lab tile or insight) |
| Upload a photo | 2 (Documents, Take photo) |
| Open the source of an answer claim | 1 from the answer (citation tab) |
| Add a reading by hand | 2 (Measurements, Add reading) |
| Write down a symptom | 1 (card on Overview) |
| Change theme or language | 2 (More / sidebar, Settings) |

## Cross-links that carry context

- "Ask about this" on a document pre-fills the consult question with the document date.
- "Ask the lab analyst" on Lab trends and "Ask the pharmacist" on the profile start a new conversation with that specialist; the question is filled in, not sent.
- A citation tab opens the drawer at the cited page with the row highlighted; "Open full document" keeps the page and highlight.
- A metric tile on Overview opens Measurements with that metric selected.

## Back behaviour

Detail screens show a text back link ("Dokumentumok") above the title; the browser and Android back button behave the same. Drawers and sheets close with Esc, the close button, a tap on the scrim, and Android back.
