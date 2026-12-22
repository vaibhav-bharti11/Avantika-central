# Antideploy runbook

One app, one deploy, no staging. Antideploy builds from the tree you push, injects the environment at
release, and serves the app on `*.antideploy.app`.

## The five lines, in this order

```
deploy/antideploy.sh login                        # prints a link and a code; approve it once
deploy/antideploy.sh app "Avantika Central" avantika-central
deploy/antideploy.sh secrets deploy/secrets.json   # write the environment BEFORE the first deploy
deploy/antideploy.sh deploy
deploy/antideploy.sh status <taskId>               # read warnings and hazards, not just the status
```

Secrets first, deploy second. A variable change applies on the next deploy, so doing it in this order
means the first thing that goes live is a site whose passcode gate and feeds are already configured,
not a public page with the gate unset.

## Which credential

Two kinds, both one human action:

- **Device flow** (`deploy/antideploy.sh login`): one link, one Approve, and the token lands in
  `~/.antideploy/config.json` at mode 0600. The link is only good for fifteen minutes, so it has to
  be minted when the person is awake, not in advance. An account token can act on more than one
  project, so it has to name the application.
- **Project API key**: created in the dashboard for one application, never expires, and identifies the
  application by itself. More clicks, no time pressure.

The script works with either: the same `~/.antideploy/config.json` holds whichever token it was given.

## Environment

`deploy/secrets.json` is a flat JSON object of the variables the handlers read. It is gitignored and
must stay that way: the file is the only copy of some of these values, and Antideploy cannot read a
value back once it has one.

A `.env` in the project tree is also read at deploy and then dropped from the build. Do not commit one.

The two Google service-account keys are JSON with real newlines. Sent as JSON they arrive intact.
The readers also accept base64 of the same JSON (`netlify/functions/_sa.mjs`), for any route that
carries only one line.

## Rollback

There is no earlier deploy of this app, so there is nothing to roll back to on the first night. What
the script keeps is `deploy/last-good.tgz`, the exact archive that was pushed. If the live site comes
up broken:

1. `deploy/antideploy.sh rollback` re-pushes that same archive unchanged. That undoes a bad
   environment change, not a bad build.
2. If the build itself is what is broken, fix it, push, and deploy again. The archive is the record of
   what was live, not a fix.
3. If it is publicly wrong rather than broken, delete the application in the dashboard. That takes the
   address down at once, and the passcode gate means nothing was readable before that.

## Two things to know before setting the environment

`CENTRAL_LEADS_URL` is the **origin only**: `https://walk-in-leads.antideploy.com`, with no path. The
handler appends `/central/snapshot` itself, so a value carrying the path calls it twice, the app answers
404, and Know Your Customer reports the source as not answering. That cost an hour of false alarm once.

`netlify/functions/_live.mjs` maps the attendance snapshot's outlet id `Embassy2` to Vasant Kunj. That
mapping is an inference from the snapshot naming three outlets (Embassy Elan, Embassy Vasant Kunj,
Kampai) while its rows carry ids kampai, embassy-elan and embassy2. It is not confirmed by anyone. If it
is wrong, Vasant Kunj's attendance is overstated by those rows and another outlet's is understated, so
it needs one word of confirmation from him.

## Updates

The app is a PWA built with `registerType: 'autoUpdate'`, so a browser picks up a new build on its next
load instead of holding a precached older bundle behind an update prompt.
