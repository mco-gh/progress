# AI Progress

How capable the best AI models are, how fast they're improving and which benchmarks still mean
something, updated every night from public data. Served at https://mco.dev/progress/.

Plain HTML, CSS and JavaScript with no dependencies and no build step.

- `index.html`, `styles.css`: the page.
- `app.js`: fills in the page. `chart.js` draws the charts. `stats.js` does the sums.
- `build/fetch.mjs`: downloads and checks every source, then writes `data/`.
- `build/benchmarks.mjs`: the benchmarks to follow, with their descriptions.
- `build/test.mjs`: checks the sums, on made-up and real data.

## Updating the data

    node build/fetch.mjs
    node build/test.mjs

It needs Node 20 or later and `unzip`, and no API keys. `.github/workflows/nightly.yml` runs both
at 09:37 UTC and commits the result.

Each source is read and checked separately. If one can't be reached, or returns far fewer rows than
before or scores out of range, its last good copy is kept, `data/status.json` records the problem
and the page shows it. The workflow fails, which makes GitHub send an email, only when a source has
been failing for more than 3 days.

Files in `data/`:

- `progress.json`: everything the page shows.
- `status.json`: when each source was last read.
- `log.json`: new models and records, dated by the night they were first noticed.

## Adding or retiring a benchmark

Add an entry to `build/benchmarks.mjs`, whose comments explain each field, and run the two commands
above. To retire one, change its group to `old`. Whether a benchmark is "still useful" is worked out
from its scores, not set by hand.

## Data sources

| Source | What's used | License |
| --- | --- | --- |
| [Epoch AI](https://epoch.ai/benchmarks) | Capabilities index, benchmark results, benchmark reviews, training compute | CC BY 4.0 |
| [METR](https://metr.org/time-horizons/) | Time horizons | CC BY 4.0 |
| [Arena](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) | Leaderboards | CC BY 4.0 |
| [OpenRouter](https://openrouter.ai/models) | List prices | Not stated |

Epoch AI collects many results from other leaderboards, which keep their own terms. The reviews
aren't in a data file, so they're read from Epoch's web page, which is the part most likely to break.

`og.png` is the link-preview image: `bash build/og/render.sh`. Bump `VERSION` in `sw.js` when files
change.

## License

Code by Marc Cohen is licensed under the [Apache License 2.0](LICENSE). If you
redistribute it or build on it, keep the [NOTICE](NOTICE) file with your copy, as the
license requires. I'd also appreciate a credit in your README and on any website or app
you make from it, such as: *Based on [AI Progress](https://github.com/mco-gh/progress) by Marc Cohen.*
The data in `data/` belongs to the sources above, under their own licenses.
