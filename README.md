# Cognate website

The public website for Cognate, a desktop app for research labs: scan data in, checked results out. The current release is called Omaha; later releases are named after cities.

Pages: Home (`index.html`), Omaha, Pipelines, Docs, Compare, Demo, Rules, Roadmap and Contact. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages from the root of `main`. Styles are in `site.css`, the page script in `cognate.js`.

`media/omaha.mp4` is the intro film (35.7 s). The first 13.8 seconds are stock footage; everything after that is drawn by code (`tools/film.html`) from a made-up scan.

### Footage credits

Mixkit clips are marked with the Mixkit Stock Video Free License (commercial and non-commercial use, no attribution required; limits in the Mixkit User Terms): https://mixkit.co/license/. The Pexels clip is under the Pexels License (free to use, attribution not required; you may not sell unaltered copies or imply endorsement): https://www.pexels.com/license/

| Folder | Clip | Source page | Used |
| --- | --- | --- | --- |
| a | Aurora borealis at dawn | https://mixkit.co/free-stock-video/aurora-borealis-at-dawn-4040/ | 0.3 s to 2.8 s |
| r1 | Rocket Launch (by Pixabay on Pexels) | https://www.pexels.com/video/rocket-launch-854266/ | 4.0 s to 5.8 s |
| r2 | Rocket Launch (same clip) | https://www.pexels.com/video/rocket-launch-854266/ | 12.0 s to 14.1 s |
| mo | Moon close-up shot | https://mixkit.co/free-stock-video/moon-close-up-shot-4081/ | 10.0 s to 11.9 s |
| ob | Observatory under a starry sky | https://mixkit.co/free-stock-video/observatory-under-a-starry-sky-4363/ | 1.0 s to 2.9 s |
| di | Large satellite dishes lined up in a meadow | https://mixkit.co/free-stock-video/large-satellite-dishes-lined-up-in-a-meadow-5292/ | 12.0 s to 13.9 s |
| ci | Aerial shot of a city at night | https://mixkit.co/free-stock-video/aerial-shot-of-a-city-at-night-42342/ | 6.0 s to 7.9 s |
| c | Cellular environment under a microscope | https://mixkit.co/free-stock-video/cellular-environment-under-a-microscope-3968/ | 1.5 s to 4.9 s |

Licenses checked December 2026. Clips marked with Mixkit's Restricted License (personal use only) were not used; every Mixkit rocket and shuttle clip was Restricted, so the rocket comes from Pexels.

To rebuild the film, cut each clip into `tools/footage/<folder>/` as 24 fps 1280x720 JPG frames (ffmpeg, `fps=24,scale=1280:720,eq=saturation=0.72:contrast=1.08:brightness=-0.03`), serve `tools/` and render `film.html` frame by frame. The frames are not kept in the repo.

The drawn part uses three.js 0.187 from jsDelivr: the slices and the 3D surface (marching cubes) come from the same made-up volume, and the bone volume and BV/TV shown in the film are counted from that volume, so they are example values, not results. The demo plays at 1.5x speed; the slogan and end card play at normal speed. Accent green matches the site: #2D873F for fills, #38A84F for thin lines and small text on dark, #48BE62 for the counted bone.

The Compare page cites its sources inline. Recheck them before changing any claim about another tool.

To preview locally: `python3 -m http.server`, then open http://localhost:8000.
