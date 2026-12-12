# Cognate website

The public website for Cognate, a desktop app for research labs: scan data in, checked results out. The current release is called Omaha; later releases are named after cities.

Pages: Home (`index.html`), Omaha, Pipelines, Docs, Compare, Demo, Rules, Roadmap and Contact. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages from the root of `main`. Styles are in `site.css`, the page script in `cognate.js`.

`media/omaha.mp4` is the intro film. The first 8 seconds are stock footage; everything after that is drawn by code (`tools/film.html`) from a made-up scan.

### Footage credits

All three clips are from Mixkit and are marked with the Mixkit Stock Video Free License (commercial and non-commercial use, no attribution required; limits in the Mixkit User Terms): https://mixkit.co/license/

| Clip | Mixkit page | Used |
| --- | --- | --- |
| Aurora borealis at dawn | https://mixkit.co/free-stock-video/aurora-borealis-at-dawn-4040/ | 0.3 s to 3.25 s |
| Scientist observing through a microscope | https://mixkit.co/free-stock-video/scientist-observing-through-a-microscope-4733/ | 4.0 s to 6.95 s |
| Cellular environment under a microscope | https://mixkit.co/free-stock-video/cellular-environment-under-a-microscope-3968/ | 1.5 s to 4.75 s |

License checked December 2026. Clips marked with Mixkit's Restricted License (personal use only) were not used.

To rebuild the film, put the 720p files in `tools/footage/{a,b,c}/` as 24 fps JPG frames (ffmpeg, `eq=saturation=0.72:contrast=1.08:brightness=-0.03`), serve `tools/` and render `film.html` frame by frame. The frames are not kept in the repo.

The drawn part (8 s to the end) uses three.js 0.187 from jsDelivr: the slices and the 3D surface (marching cubes) come from the same made-up volume, and the bone volume and BV/TV shown in the film are counted from that volume, so they are example values, not results. To re-render only the drawn part, open `film.html?nointro`, render frames 192 onward, and join them after the first 8 seconds of the current `media/omaha.mp4`.

The Compare page cites its sources inline. Recheck them before changing any claim about another tool.

To preview locally: `python3 -m http.server`, then open http://localhost:8000.
