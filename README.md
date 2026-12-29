# Cognate website

The public website for Cognate, a desktop app for research labs: scan data in, checked results out. The first release is called Visualizer 0.

Pages: Home (`index.html`), Visualizer 0, Workflows, Lite, Vision and Pricing in the menu; Docs, Compare, Rules, Roadmap and Contact from the footer. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages from the root of `main`. Styles are in `site.css`, the page script in `cognate.js`.

`media/intro.mp4` is the intro film (52 s). The first 13.8 seconds are 17 fast shots of real footage; everything after that is drawn by code (`tools/film.html`, and `tools/workflow.js` for the custom workflows part) from a made-up scan and made-up tissue sections. The closing lines play over the blue cell clip.

### Pricing, sign-in and payment

`pricing.html`, `account.html` and `pay.html` share `shop.js` and `pricing.css`. Prices are in `plans.js`. `shop-config.js` decides whether the page shows a waitlist (`open: false`, the default) or sign-in and checkout, which need the account server in the app repo (`backend/`). To try both together with pretend payments:

```
cd cognate/backend
COGNATE_BILLING=test python -m cognate_accounts --data ./data serve --site ../../cognate-site
```

and set `open: true` in `shop-config.js`. The sign-in code lands in `data/outbox/`. `demo.html`, `omaha.html` and `pipelines.html` only forward old links (to Pricing, Visualizer 0 and Workflows); the old pages are in the git history.

### Footage credits

Every clip may be used commercially. Checked December 2026.

- Mixkit: marked Stock Video Free License on the clip page (commercial use, no attribution required): https://mixkit.co/license/. Clips marked Restricted are never used.
- Pexels: Pexels License (free to use, no attribution required; do not sell unaltered copies or imply endorsement): https://www.pexels.com/license/
- NASA: NASA footage is generally not copyrighted. Do not imply that NASA endorses Cognate; no NASA logo is shown on purpose: https://www.nasa.gov/nasa-brand-center/images-and-media/
- CC0: released to the public domain by the authors. The cells are A549 lung carcinoma cells (https://pmc.ncbi.nlm.nih.gov/articles/PMC9560164).

The typing clips are modern re-creations of the 1980s, not archive film.

| Folder | Clip | Source page | License | From |
| --- | --- | --- | --- | --- |
| aur | Aurora borealis at dawn | https://mixkit.co/free-stock-video/aurora-borealis-at-dawn-4040/ | Mixkit | 0.3 s, 4x |
| peak | Timelapse of a mountain in a forest | https://mixkit.co/free-stock-video/timelapse-of-a-mountain-in-a-forest-43145/ | Mixkit | 0.2 s, 10x |
| engine | Apollo 11 launch, engines at 500 fps, camera E-8 | https://commons.wikimedia.org/wiki/File:Apollo_11_launch,_video_of_engines_at_500_fps_(camera_E-8).ogv | NASA | 62 s, 42x |
| moonw | Apollo 11 moonwalk montage | https://images.nasa.gov/details/Apollo_11_moonwalk_montage_720p | NASA | 98 s, 10x |
| type1 | Person typing on a keyboard, by MART PRODUCTION | https://www.pexels.com/video/person-typing-on-a-keyboard-8888977/ | Pexels | 8.6 s |
| type2 | Man typing on a keyboard, by MART PRODUCTION | https://www.pexels.com/video/man-typing-on-a-keyboard-8889187/ | Pexels | 1.2 s |
| type4 | A person typing on the keyboard, by MART PRODUCTION | https://www.pexels.com/video/a-person-typing-on-the-keyboard-8888432/ | Pexels | 6.0 s |
| r1, r2 | Rocket Launch, by Pixabay | https://www.pexels.com/video/rocket-launch-854266/ | Pexels | 4.0 s (1.4x), 11.6 s (2.2x) |
| walk | Spacewalk 101 (jsc2026m000932) | https://images.nasa.gov/details/jsc2026m000932_Spacewalk_101_AVAIL1080p | NASA | 170.1 s, 3.1x |
| sun | SDO view of the April 17, 2016 solar flare (12224) | https://images.nasa.gov/details/GSFC_20160426_SDO_m12224_SolarFlare | NASA | 24.2 s, 5x |
| mars1, mars2 | Perseverance Rover's Descent and Touchdown on Mars, NASA/JPL-Caltech | https://images.nasa.gov (search JPL-20210222-M2020f-0001) | NASA | 13.2 s (2x), 134 s (7x) |
| board | Scientist student solving formulas on a blackboard | https://mixkit.co/free-stock-video/scientist-student-solving-formulas-on-a-blackboard-4619/ | Mixkit | 0.1 s |
| scope | Female scientist observing through a microscope | https://mixkit.co/free-stock-video/female-scientist-observing-through-a-microscope-4773/ | Mixkit | 0 s, 3x |
| tetra | Tetrapolar division of an A549 lung carcinoma cell, Figure 1 video 3, Sato, Rancourt and Sato | https://doi.org/10.5061/dryad.pk0p2ngp5 | CC0 | 0.17 s, slowed |
| blue, end | Cellular environment under a microscope | https://mixkit.co/free-stock-video/cellular-environment-under-a-microscope-3968/ | Mixkit | 1.5 s (2.5x at the end of the opening, normal speed under the closing lines, 156 frames) |

To rebuild the film, cut each clip into `tools/footage/<folder>/` as 24 fps 1280x720 JPG frames (`001.jpg` on; the number of frames per shot is in `SHOTS` in `tools/film.html`; grade `eq=saturation=0.78:contrast=1.08:brightness=-0.02`), serve `tools/` and render `film.html` frame by frame. The frames are not kept in the repo.

The drawn part uses three.js 0.187 from jsDelivr: the slices and the 3D surface (marching cubes) come from the same made-up volume, and the bone volume and BV/TV shown in the film are counted from that volume, so they are example values, not results. The custom workflows part is worked out the same way from made-up cells: every angle, count and the 9 of 10 agreement are example values, and the screen says so. The demo plays at 1.5x speed; the slogan and end card play at normal speed. Accent green matches the site: #2D873F for fills, #38A84F for thin lines and small text on dark, #48BE62 for the counted bone.

The Compare page cites its sources inline. Recheck them before changing any claim about another tool.

The AI limits (`ai_requests`, `assist_steps`) are in `plans.js` and written out in `pricing.html`; change both. When they are confirmed, take "proposed" out of `pricing.html`. The 14-day refund is marked proposed too, in `pricing.html`, `refunds.html` and `shop.js`.

To preview locally: `python3 -m http.server`, then open http://localhost:8000.
