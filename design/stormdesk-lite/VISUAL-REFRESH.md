[Lite guide](SPECIFICATION.md) · [Validation](VALIDATION.md)

# Review the Today screen

Use the [design preview](https://app.mystormdesk.com/lite/preview/) to discuss spacing and hierarchy with sample readings. Use [Lite](https://app.mystormdesk.com/lite/) for interaction and source checks. The [current capture](../../docs/images/lite.webp) comes from the shipping page with a simulated station.

## Read from top to bottom

1. **Place and source.** A long name should leave room for the location control and the route back to the full dashboard.
2. **Current conditions.** The measured temperature is largest. The apparent temperature, high, low and rain probability need their own labels. Check that a late observation still has a visible age.
3. **Measurements.** Compare wind direction, speed, gusts, humidity and accumulated rain. Check wide numbers in both unit systems.
4. **Navigation.** Each destination should be reachable by touch or keyboard. Keep the active tab identifiable when color alone is hard to distinguish.

## Try the edges

Inspect at phone, tablet and desktop widths in light and dark modes. Increase the text size and try a long warning. Verify the warning remains readable and the controls stay within reach. Test an interrupted refresh independently from an empty first visit. Returning to the station after browsing a town should bring back the station name and readings.

Share only a [reproducible demo capture](../../scripts/README.md). Include the viewport and the step that exposed the problem.
