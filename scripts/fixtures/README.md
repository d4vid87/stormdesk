[Capture guide](../README.md) · [StormDesk](../../README.md)

# Weather fixtures

The [KFWS image](hookecho-kfws-20260926.png) records a HookEcho radar frame from September 26, 2026. It is a historical example. The Fort Worth temperatures, alerts and station observations in the preview are simulated independently, so they cannot establish what happened during that storm.

Run `python3 scripts/serve-design-preview.py 8145` from the project root and use `?view=radar&motion=off` on its local URL for the still frame. With live radar enabled, the external viewer can show a different place and time.

Keep recordings clearly dated. Use synthetic readings for public examples. Never commit station exports, personal map links or service keys. The GitHub field guide uses fresh browser captures and does not embed the recorded radar image.
