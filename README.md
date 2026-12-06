# Fast Shelly Wall Dashboard, HomeKit style

A Home Assistant integration.

Build **fast, static pages for wall displays** from inside Home Assistant, without writing code.

The normal Home Assistant dashboard loads a few megabytes of JavaScript and renders hundreds of
components. On a slow display (Shelly Wall Display, an old tablet, a kiosk browser) that means
seconds of white screen, laggy taps and random reloads. A dashboard made here is **one small HTML file** that
talks to the Home Assistant WebSocket API directly: it subscribes only to the entities on the
page and calls services when you tap. It loads instantly and stays smooth.

The builder lives in the sidebar ("Wall dashboard"). The look follows the Apple Home app: rounded tiles, a status row, big readable text. You pick entities, tiles, colours and icons; it
writes the HTML file and gives you the address plus a 6-digit pairing code for the display.

## What a page can show

| Tile | Behaviour |
|------|-----------|
| Light | tap = toggle, optional brightness bar on the tile, long press = big slider |
| Switch | tap = toggle (switch, input_boolean, fan, media player…) |
| Button (run) | runs a script, scene, automation or button entity |
| Thermostat | big current temperature, tap = target temperature and mode sheet |
| Alarm | arm with one tap, disarm with a PIN keypad |
| Sensor | value (big, or icon with value) |
| Group (list) | "3 open" style summary, tap = list of entities with toggles |
| Camera | tap = full-screen snapshot stream |
| Cover / gate | tap = open / stop / close sheet |
| Lock | tap = lock / unlock |

Plus: a status row of small tiles, a header with clock, outside and room temperature, a sleep
screen (big digital or analog clock) after N seconds, and a doorbell hook that pops up the
first camera tile and plays a chime.

Four themes (pastel, Shelly red, dark, light) or a custom background: plain colour, gradient or
image, with light or dark text. Tiles come in four sizes (normal, wide, tall, big) on a
columns × rows grid you choose. Size presets for the Shelly Wall Display (480 × 480) and
tablets, or any custom size.

## Security

* Every page gets its **own non-admin Home Assistant user** ("Wall page: Bedside") with a
  long-lived token. The display never holds your admin credentials.
* The display obtains the token with a **one-time 6-digit pairing code** that expires after
  10 minutes. Wrong attempts are rate-limited. Nothing to type on the display except six digits.
* **Revoke token** invalidates a page's token at once (every display must pair again).
  Deleting a page removes its file, user and token.
* The page file is static. It contains the layout and the icons it uses, no credentials.

## Install

### HACS (custom repository)
1. HACS → Integrations → ⋮ → Custom repositories → add this repository as *Integration*.
2. Install **Fast Shelly Wall Dashboard**, restart Home Assistant.
3. Settings → Devices & services → Add integration → **Fast Shelly Wall Dashboard**.

### Manual
Copy `custom_components/wallpage` into your `config/custom_components/` folder, restart,
then add the integration.

## Use

1. Sidebar → **Wall dashboard** → *New page*. Give it a name, pick the display size and theme.
2. Add status tiles (top row) and action tiles. Pick an entity; the name fills in by itself.
   Change icon and colour if you like. The preview on the right is live.
3. **Save**, then **Generate page**. The file is written to `config/www/wallpage/<slug>.html`
   and served at `http://<home-assistant>:8123/wall/<slug>.html`.
4. **Pairing code** → open the address on the display, type the code. Done.

### Shelly Wall Display
Settings → Screen → *Web page* (the name varies between firmware versions), enter the page
address and enable it. Use the plain `http://` LAN address of Home Assistant; the display's
browser does not accept self-signed certificates.

### Updating a page
Edit, Save, Generate. The display picks up the new file on its next reload (reload the web
page on the display or let the sleep screen do it). The token stays valid.

## How it works

* `custom_components/wallpage/__init__.py`: WebSocket commands for the builder
  (`wallpage/list|save|delete|generate|render|pair_code|revoke|icons`), an unauthenticated
  `POST /api/wallpage/pair` for the one-time code exchange, static paths and the sidebar panel.
* `generator.py`: sanitises the layout and fills `www/template.html` (the page) with the
  layout JSON and the subset of icons it uses.
* `www/panel.js`: the builder, a plain custom element, no build step.
* Layouts are stored in `.storage/wallpage.pages`.

## Limitations

* No custom cards: the tile set above is what there is. It is deliberately small so the page
  stays fast.
* Camera tiles use snapshots through Home Assistant's camera proxy (about 1 per second), not a
  video stream.
* The pairing endpoint is reachable without login (it has to be, the display has no token yet).
  It only accepts a valid 6-digit code and locks after 20 wrong attempts in 10 minutes.

## Licence

MIT. Icons are from [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0).
