# Knowledge base

Short, cited articles about railway construction and operations. The web app shows them in its side panel and links to them from the mode buttons, the limit warnings and the scorecard (spec 009).

## Licence

Article text in this folder is licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (KB-003). By contributing you agree to release your text under that licence. Quote sources briefly and in your own words; do not paste copyrighted text.

## Adding or changing an article

1. Add or edit `knowledge/<id>.md`. The id uses lower-case letters, digits and hyphens.
2. Start the file with front matter (KB-001):

   ```
   ---
   title: Trams and light rail
   summary: One sentence for the article list.
   modes: tram
   requirements: SIM-002, UI-003
   updated: 2026-11-28
   ---
   ```

   `modes` lists the modes the article covers (`hsr`, `reg`, `tram`, `brt`, `cable`). `requirements` lists the requirement IDs the article informs. Both may be empty, but each ID must exist in a spec.
3. Write in plain words. Lead each section with its point, then give the numbers in a table with units.
4. End with `## Sources`: at least two `https` links to pages you actually read (KB-002). Mark numbers you calculated from sources as derived, and call any number the engine uses without a source a placeholder.
5. Link another article with `[text](kb:article-id)`.
6. Keep to the supported Markdown (KB-005): `##` and `###` headings, paragraphs, bullet and numbered lists, pipe tables, `**bold**`, `*italic*`, `` `code` `` and links. Anything else shows as plain text.
7. Run `npm test`. It checks the front matter, the sources, the size limit of 40 kB and the requirement IDs.
8. Open a pull request.

If your change affects a number the engine uses, also change the requirement that sets it (for example SIM-002) and add the source to `docs/calibration.md`. Articles explain the model; specs define it.
