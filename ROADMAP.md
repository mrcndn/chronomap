# ChronoMap Roadmap

> ChronoMap's goal is to facilitate the digitization of state borders throughout all of world history.
> This roadmap lists the steps to reach that goal in order of priority.

---

## Priority 0 — UX Cleanup

Core quality and usability improvements to complete before the open-source launch.

- [ ] **General Undo/Redo History** — Undo/redo support for polity, era, territory, and landmark edits. Currently only available for drawing and GCP. Command pattern implementation, max 50 steps.
- [ ] **Import File Validation** — Schema validation for uploaded `.chronomap.json` files. Clear error messages for malformed files.
- [ ] **Error Message Improvements** — Replace `catch { /* cancelled */ }` blocks with meaningful user feedback.
- [ ] **Accessibility** — `aria-label`, keyboard navigation, focus rings. Basic a11y compliance.
- [ ] **CONTRIBUTING.md** — Contribution guide: dev environment setup, PR guidelines, code style.
- [ ] **GitHub Actions CI** — Automated `tsc --noEmit` and `vite build` checks on push/PR.
- [ ] **CHANGELOG.md** — Version history. Semantic versioning.

## Priority 1 — Editor Polish

Features that make the editor attractive and useful for open-source release.

- [ ] **Timeline Animation** — Play/pause button on the slider. Years auto-advance, borders animate in real time. Speed control (1x, 2x, 5x). The most impactful feature for demos and promotional videos.
- [ ] **Export Map View as PNG** — Save the current map view as an image with one click. Optional year label, legend, and watermark. For researchers, students, and bloggers.
- [ ] **GeoJSON Import** — Create territories by importing external GeoJSON files. Compatibility with GADM, Wikidata, and academic datasets.
- [ ] **URL Sharing** — Encode year, zoom, and center coordinates in the URL hash. Anyone opening the link sees the same view. Example: `#year=1453&lat=41&lng=29&z=8`. Viewer-only mode: `?mode=view&project=URL` for read-only access.
- [ ] **More Example Projects** — 3-4 impressive `.chronomap.json` files such as the Roman Empire, Mongol Empire, and Europe 1914. Demonstrates the project's capabilities.
- [ ] **Custom Tile Provider Support** — Let users enter their own tile URL: OSM, MapBox, Stamen, Thunderforest, etc. A "bring your own tiles" approach.
- [ ] **Live Demo Deployment** — Automatic deployment on Vercel or Netlify. Clickable demo link from the README.

## Priority 2 — Advanced Features

Features that set the project apart from other map tools, with high viral potential.

- [ ] **Animated GIF/Video Export** — Select a year range and record the timeline as GIF/WebM. For sharing on Reddit, Twitter, and YouTube.
- [ ] **Embed Widget** — Embeddable read-only map via `<iframe>` for blogs, articles, and wikis. Critical for academic use and adoption.
- [ ] **Wikidata Integration** — Auto-fetch information when typing a polity name: founding/dissolution dates, capital, flag colors, Wikipedia link. Speeds up data entry.
- [ ] **Search** — Search by polity, landmark, or era name. Essential for navigation in large projects.
- [ ] **Comparison Mode** — Show two different years side by side. Visually compare border changes.
- [ ] **Multi-Language Support** — i18n infrastructure exists, Turkish and other languages need to be added.
- [ ] **Mobile Viewer** — Responsive layout for screens below 768px. Large touch targets, view-only mode. The editor stays desktop-only.

## Priority 3 — Community Platform (Phase 2)

Backend and community features that transform ChronoMap into a platform where multiple users can contribute.

**Vision:** A "Wikipedia + Leaflet + Git" model — anyone can create, edit, and contribute to maps. Every change is versioned and reversible. The API is open; others can build their own applications on top of the data.

### Phase 2a — Backend Foundation

**Architecture:** FastAPI + PostgreSQL/PostGIS + Redis (cache) + MinIO (media/images). ORM: SQLAlchemy + GeoAlchemy2.

- [ ] **Backend API Project** — Set up FastAPI project with PostgreSQL + PostGIS. Map, polity, territory, era, and landmark CRUD endpoints. Spatial queries (`?year=1453&bbox=...`, point-in-polity lookup).
- [ ] **User System** — Registration, login, profile. JWT-based auth (FastAPI Users). Roles: admin, moderator, contributor.
- [ ] **Fuzzy Date Support** — `fuzzy_date` composite type: `{value, precision, label}`. Precision levels: exact, decade, century, approximate. Negative values for BCE years. Examples: `1453/exact` → "1453 AD", `1200/approximate` → "~1200 AD", `1290/decade` → "1290s", `100/century` → "2nd century".
- [ ] **Ruler/Leader Database** — Ruler lists linked to polities. Fields: name, title, dynasty, reign period (fuzzy_date), portrait, birth/death, Wikipedia/Wikidata links. Roles: emperor, king, sultan, caliph, khan, duke, etc.
- [ ] **Rich Polity Metadata** — Native name (`name_native`), alternative names, founding/dissolution dates (fuzzy_date), flag/coat of arms images, predecessor/successor state links, Wikidata ID, Wikipedia URL, peak territory year (`at_peak_year`).
- [ ] **Territory Types** — Distinction between core, claimed, occupied, and vassal territories. Source citation (`source_citation`) field.
- [ ] **Docker Compose** — PostGIS, Redis, MinIO, API, and Frontend all up with a single command.

### Phase 2b — Frontend Adaptation

- [ ] **API Integration** — Connect the frontend to the API instead of localStorage. Backward compatibility via `.chronomap.json` import/export endpoints.
- [ ] **Home / Discovery Page** — Featured maps, search, categories. A Wikimapia-style community experience.
- [ ] **Map Detail Page** — View mode (timeline + map + info panel: active era, states, rulers, notable events) and edit mode (existing editor).
- [ ] **Polity Detail Page** — Full-page polity information: flag, name, type, founding-dissolution, description, ruler timeline and list (with portraits).
- [ ] **Rich Polity Form** — Name, native name, alternative names, type, color/opacity, founding/dissolution (fuzzy_date picker), description, Wikipedia/Wikidata.
- [ ] **Ruler Form** — Name, title, dynasty, reign period, birth/death, portrait, departure note.
- [ ] **Fuzzy Date Component** — Reusable input: year + precision selector (exact/approximate/decade/century/custom label) + preview.

### Phase 2c — Contributions & Versioning

- [ ] **Versioning** — Git-like change history. Every edit is recorded in a `change_history` table (entity_type, before/after JSONB, commit message). Revert support.
- [ ] **Contribution System** — Pull request-like workflow: fork → edit → submit contribution (title + description + diff) → moderator reviews, previews on map → approve/reject/comment. On approval: merge + `map.version++`.
- [ ] **Map Permissions** — Public / private maps. Collaborator roles: view, contribute, edit, admin.
- [ ] **Moderation Tools** — Tools for community moderation.

### Phase 2d — Advanced Features

- [ ] **Wikidata Integration** — Auto-fetch polity/ruler information.
- [ ] **Cross-Map Links** — A polity can be referenced across multiple maps.
- [ ] **Search API** — Search maps, polities, and rulers. PostgreSQL Full-Text Search.
- [ ] **Self-Hosting Documentation** — Docker Compose setup guide.
- [ ] **REST API Documentation** — OpenAPI/Swagger. Open API for third-party applications.

### API Endpoint Summary

```
Auth:          POST /auth/register|login|logout|refresh, GET /auth/me
Maps:          GET|POST /maps, GET|PATCH|DELETE /maps/:slug, export/import
Polities:      CRUD /maps/:slug/polities, GET detail + rulers + territories
Rulers:        CRUD /maps/:slug/polities/:id/rulers
Territories:   CRUD /maps/:slug/territories (?year= filter)
Eras:          CRUD /maps/:slug/eras
Landmarks:     CRUD /maps/:slug/landmarks (?year=&bbox= filter)
Contributions: GET|POST /maps/:slug/contributions, approve/reject
History:       GET /maps/:slug/history, revert
Queries:       GET /maps/:slug/query?year=&bbox=, polity-at?year=&lat=&lng=
Search:        GET /search?q=&type=map|ruler|polity
```

---

*This roadmap will evolve based on community feedback. To contribute, see the [Contributing](README.md#contributing) section.*
