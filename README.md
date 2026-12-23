# taban

taban checks payment CSV files for IBANs with bad check digits; this checker is one TypeScript file with no dependencies.

Checks every IBAN column in a CSV file for wrong length, bad characters and failed mod-97 check digits.

## Install

```sh
git clone https://github.com/tahuq/taban
cd taban
```

It needs Node.js 22.18 or newer, which runs TypeScript directly; the whole tool is `index.ts`.

## Usage

```sh
node index.ts sample.csv
```

Pass several files at once, or `-` to read standard input. From your own code:

```ts
import { readFileSync } from "node:fs";
import { check } from "./index.ts";

for (const f of check(readFileSync("sample.csv", "utf8"))) console.log(f.line, f.message);
```

## What it checks

- An IBAN whose mod-97 check (ISO 13616) does not give 1.
- An IBAN whose length does not match its country, for the countries in the built-in table.
- Characters other than letters and digits; spaces are removed before checking.

## Options

| Option | Effect |
|---|---|
| `--json` | print one JSON object per finding |
| `--quiet` | print nothing; only set the exit status |
| `--max N` | stop after N findings |

## Example

Running it on the `sample.csv` file in this repository prints:

```text
sample.csv:4: DE89370400440532013001 fails the mod-97 check
sample.csv:5: NL IBAN must be 18 characters, got 17
```

## Exit status

`0` when nothing is found, `1` when there are findings, `2` when a file cannot be read.

## Use in CI

Run `node index.ts <files>` as a build step. The job fails when taban finds IBANs with bad check digits in your payment CSV files, and the log shows each file and line. Add `--json` if another tool reads the output.

## Design

- Findings are sorted by line, so two runs over the same input print the same report.
- Findings go to standard output and errors to standard error.
- No network access, no configuration file and no dependencies; flags only.

## FAQ

**Does it change my files?**
No. taban only reads its input and never writes to it.

**Can it check many files at once?**
Yes. Pass them all on the command line; the exit status covers the whole run.

## Background

The two check digits after the country code catch nearly all single-digit typos and swaps. Each country fixes its IBAN length: 22 characters for Germany and the UK, 27 for France and Italy. The mod-97 check moves the first four characters to the end and turns letters into numbers. A passing check proves the number is well formed, not that the account exists.

## Limitations

Country lengths are built in for common SEPA countries only.

## License

MIT. See [LICENSE](LICENSE).
