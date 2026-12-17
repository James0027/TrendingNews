# TrendRadar independent integration

Pinned source: sansan0/TrendRadar commit ceabb027fe9bbdafec59dbbfa12cb46c2ba256ce (v6.11.0), GPL-3.0. It is checked out and run separately; no upstream GPL code is copied into this MIT website.

The workflow restores the website's durable data branch, runs a localhost snapshot compatibility bridge on port3001, and configures TrendRadar to read its /api/s. It reuses collected rankings instead of crawling platforms again. International RSS is analyzed separately. HTML and SQLite artifacts are retained for14 days; Actions cache carries analysis history between runs (cache eviction can reset history); reports branch contains HTML and Pages includes the latest report. Notifications and all paid AI features are disabled by default. Browser keywords are browser-local; the server report vocabulary is this folder's frequency_words.txt. They do not silently synchronize.

Local setup (Python 3.12+, Node 24): clone the pinned TrendRadar source, install its pyproject, run this site's Node server, then run `python scripts/configure-trendradar.py /absolute/path/to/TrendRadar` and `python -m trendradar` from that checkout. Set COLLECT_ORIGIN for a different local API origin.

The report workflow requires GitHub Actions to be enabled on the user's fork; until a real run is observed, workflow presence is not evidence of scheduled operation. Add AI/notification credentials only through your own environment/secrets when intentionally enabling those modules.
