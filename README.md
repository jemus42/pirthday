# Pirthday Calculator

You turn 10 once, but you also turn 10π once, and nobody ever brings a cake for that.
This site works out when your age hits multiples of π and a few other constants, so you can celebrate those days too.

Try it: <https://jemus42.github.io/pirthday/>

> This is a just-for-fun project, and it is completely LLM-generated: code, design, documentation and this README.

## What it does

- Finds your pirthdays (π), eirthdays (e), phirthdays (φ, the golden ratio) and deltirthdays (δ, a Feigenbaum constant).
- Compares up to 6 people on a timeline or in a list.
- Lets you choose how contrived it gets, from plain multiples like 12π to powers, roots, exponentials and factorials.
- Exports upcoming dates as an `.ics` file for your calendar.
- Keeps everything in the page's link, so you can bookmark or share a group.

There is no server-side code and nothing you enter is sent to the site's server.
A shared link does contain the names and birthdays you entered, so anyone who has it can read them.

## Running it

Open `index.html` in a browser.
There are no dependencies and no build step.

The tests need Node:

```sh
node test.js
```

## How dates are calculated

An age like 12π ≈ 37.6991 is split into whole years and a remainder.
The whole years are added to the birthday, and the remainder is converted to days using the length of that calendar year, rounded to the nearest day.
