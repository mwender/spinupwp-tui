---
title: Coming soon → SpinupTUI Samurai
date: 2027-01-01
summary: Sentinel already tells you why a site went down. SpinupTUI 1.4.0 helps you fix it, one site at a time. We're aiming for the week of January 4.
---

Since 1.3.0, Sentinel has been telling us *why* our sites go down. That raised a new question: who's going to do all the things it recommends?

**SpinupTUI 1.4.0 is our answer, and we're aiming to release it the week of January 4.** Here's what we've been working on.

## A to-do list that starts with a site

Sentinel's recommendations become to-dos, and a new **Reports** tab helps you work through them. Pick a site, see what needs doing, and take the jobs one at a time.

## ⟁ Meet Samurai

Some of those jobs are a line or two of nginx: block a scanner, or turn away a crawler. Samurai is a new module that shows you the exact rule, applies it when you say so, and checks the site from outside. If a check fails, it puts things back the way they were.

It's already at work on our own production sites.

## Want to try it early?

The pre-release is on npm now:

```
bun add -g spinuptui@next --no-cache
```

It's the version we're running ourselves while we finish testing. If you'd rather wait, the full story comes with the release.

Found something odd? [Tell us on GitHub](https://github.com/mwender/spinupwp-tui/issues).
