# michaeldrotar.com

> My personal website

## Tabby

[Projects](https://www.michaeldrotar.com/projects) lists Tabby with links to [its website](https://www.gettabby.org/), [GitHub repository](https://github.com/michaeldrotar/tabby), and [Chrome Web Store listing](https://chromewebstore.google.com/detail/tabby/jjkakicjobpalhifpeaggabpgdllmmob).

The [Tabby repository](https://github.com/michaeldrotar/tabby/tree/main/pages/marketing) owns the marketing site and demo tests. Its Vercel project deploys the marketing app from `main`. The portfolio's `/projects/tabby` route redirects to the website, and the `/companion`, `/focus`, and `/playground` routes beneath it redirect to the corresponding designs.

Run `npm ci`, `npm run dev -- --port 5183`, and open [the local Projects page](http://localhost:5183/projects). Check Tabby's three links and the redirects to the marketing site. Run `npm test -- --runInBand --coverage=false` and `npm run build` before publishing.

## Riftwright

[Riftwright](https://www.michaeldrotar.com/riftwright) is a browser game with its own package in [`riftwright`](riftwright/README.md). `npm run build` builds it into `public/riftwright` along with the site. To play it under `npm run dev`, run `npm run build:riftwright` first.

## Parallax

[Parallax](https://www.michaeldrotar.com/parallax) is an idle game with its own package in [`parallax`](parallax/README.md). `npm run build` builds it into `public/parallax` along with the site. To play it under `npm run dev`, run `npm run build:parallax` first.
