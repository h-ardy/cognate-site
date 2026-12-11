# Cognate website

The public website for Cognate, a desktop app for research labs: scan data in, checked results out. The current release is called Omaha; later releases are named after cities.

Pages: Home (`index.html`), Omaha, Pipelines, Docs, Compare, Demo, Rules, Roadmap and Contact. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages from the root of `main`. Styles are in `site.css`, the page script in `cognate.js`.

`media/omaha.mp4` is the intro film. Every frame is drawn by code from a made-up scan (no stock footage), so there are no third-party licenses to track.

The Compare page cites its sources inline. Recheck them before changing any claim about another tool.

To preview locally: `python3 -m http.server`, then open http://localhost:8000.
