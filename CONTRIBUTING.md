# Contributing

Thanks for helping make MCP setup easier. Suggestions, bug reports and pull requests are welcome.

## Suggest a server

Open an issue with the **Suggest an MCP server** template. Include the server's official address or package name and a link to its own documentation. Only official servers from the provider are added to the catalog.

## Change the code

The browser app and the helper share one engine and one catalog:

- `app/source/src/engine.js` builds every app's settings.
- `app/source/src/recipes.js` is the server catalog.

Edit those in `app/source/src`, then copy them to the helper with `npm run sync` in `app/helper`. A helper test fails if the copies differ.

## Tests first

Every change needs a test, and every bug fix needs a test that fails before the fix.

```bash
(cd app/source && npm ci && npm run build && npm test)
(cd app/helper && npm ci && npm test)
```

The browser tests drive Chrome. Set `CHROME_PATH` if Chrome is not in its usual place; without Chrome those tests are skipped.

After changing the browser app, rebuild it and copy `app/source/dist/index.html` to `app/MCP-Dock.html` so the ready-to-open copy stays current.

## Writing

Use plain words and US spelling. Say what the person should do, in the order they do it.
