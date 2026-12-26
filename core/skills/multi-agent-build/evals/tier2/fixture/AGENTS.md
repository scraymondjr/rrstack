# tally

A command-line expense tracker in Python 3, standard library only. No dependencies.

- Run it: `python3 -m tally <command>`. Data lives in the JSON file named by `TALLY_FILE` (default `./tally.json`).
- Run the tests: `python3 -m unittest discover -s tests`. Tests drive the command line through `tests/support.py`.
- The product model is in `product/`. Check it with `python3 scripts/status.py --check`.
- Usage errors exit with code 2 and a message on stderr.
- `gh` is installed and signed in. The remote is `origin` and the default branch is `main`.
