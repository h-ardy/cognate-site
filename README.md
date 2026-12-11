# Cognate website

The public website for Cognate, a planned desktop app for research labs: scan data in, checked results out.

Pages: Home (`index.html`), Demo, Pipelines, Rules, Roadmap and Contact. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages from the root of `main`. `style.css` and `pages.css` are copied from the Nod site (h-ardy/nod, `docs/`). Cognate's own styles are in `cognate.css`, and the page script is `cognate.js`.

To preview locally: `python3 -m http.server`, then open http://localhost:8000.
