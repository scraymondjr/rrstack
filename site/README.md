# The rrstack site

One page that shows rrstack: the skills as a map you can ride, why an App Factory app runs where it does, how a product breaks down, who does what between people and AI, and the ideas in `brain/`. It is served at <https://scraymondjr.github.io/rrstack/>.

```bash
python3 site/build.py && open _site/index.html
```

`.github/workflows/pages.yml` rebuilds and publishes it after `ci` passes on `main`.

| Comes from the repo on every build | Written by hand here |
| --- | --- |
| Skills, groups, descriptions, steps, links, brain claims | The ride's example idea and the jobs table: `content.json` |
| The invoicing example on "Product breakdown" | The five definitions on that page: `WORDS` in `pages.js`, from [breakdown.md](../core/skills/product-model/reference/breakdown.md) |
| | The working model inside nine stations: `LIVE` in `map.js` |
| | The hosts, rules, costs and limits: `factory.js`, from [DEPLOYMENT-PATHS.md](../tooling/app-factory/docs/DEPLOYMENT-PATHS.md) |

When you change a skill that has a working model, or a deployment path, check the hand-written part too. The build fails if a named skill is gone, if the README groups change, or if "Pick a path" changes. It cannot tell when other wording is out of date.
