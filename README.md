# Arham Jamshaid, portfolio

Live site: [arhamj951.github.io](https://arhamj951.github.io)

The portfolio of Arham Jamshaid, a full-stack developer in Lahore, Pakistan. Visitors pick the kind of role they're hiring for, and a small 3D stack lights up the matching layers.

## Files

Plain HTML, CSS and JavaScript on GitHub Pages, with no build step.

```
index.html     the page
styles.css     styles, with a dark and a light theme
site.js        the 3D stack and its game, the measured results, the project tabs and the chat
lens.js        bends the page behind the floating glass, in Chromium browsers
engines-worker.js  runs and times the speed tests
engines.js     engines from three of my apps, bundled for the speed tests
engines.src.ts  what engines.js is built from
favicon.svg    tab icon
img/           portrait and project screenshots
```

The chat calls a Cloudflare Worker, so no keys are stored here. If the worker is unavailable, the chat gives short prepared answers.

## Run it locally

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080. The chat worker accepts requests from this port.

## Rebuild the speed tests

Clone [smart-csv-import](https://github.com/arhamj951/smart-csv-import), [ask-the-docs](https://github.com/arhamj951/ask-the-docs) and [pathway-builder](https://github.com/arhamj951/pathway-builder) at the paths used in `engines.src.ts`. Then run this from an installed `smart-csv-import`:

```bash
npx rolldown <path-to-this-repo>/engines.src.ts --file <path-to-this-repo>/engines.js --format esm --minify
```
