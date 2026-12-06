"""Take the README screenshots from the local test instance (headless Chrome over the DevTools protocol).

usage: .venv\\Scripts\\python dev\\shoot.py <config dir with test-login.txt> <out dir>
"""
import asyncio, base64, json, subprocess, sys, time, urllib.request, pathlib
import aiohttp
urllib.request.install_opener(urllib.request.build_opener(urllib.request.ProxyHandler({})))   # never go through a system proxy for localhost

HA = "http://127.0.0.1:8124"
CLIENT = HA + "/"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
cfg = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
login = dict(l.strip().split("=", 1) for l in (cfg / "test-login.txt").read_text().splitlines() if "=" in l)

def post(path, data, headers=None):
    req = urllib.request.Request(HA + path, data=json.dumps(data).encode(), headers={"Content-Type": "application/json", **(headers or {})})
    return json.load(urllib.request.urlopen(req, timeout=20))

# ---- 1. tokens through the normal login flow
f = post("/auth/login_flow", {"client_id": CLIENT, "handler": ["homeassistant", None], "redirect_uri": CLIENT})
r = post(f"/auth/login_flow/{f['flow_id']}", {"username": login["user"], "password": login["pass"], "client_id": CLIENT})
code = r["result"]
tok = json.load(urllib.request.urlopen(urllib.request.Request(HA + "/auth/token", data=f"grant_type=authorization_code&code={code}&client_id={CLIENT}".encode()), timeout=20))
ACCESS, REFRESH = tok["access_token"], tok["refresh_token"]
print("tokens ok")

DEMO = {
    "name": "Bedside", "title": "Home", "width": 480, "height": 480, "theme": "pastel", "columns": 2, "rows": 3, "clock": True, "sleep_after": 300, "sleep_clock": "digital",
    "header": {"outside": "sensor.outside_temperature", "temp": "", "humidity": "sensor.outside_humidity"},
    "status": [
        {"id": "st1", "type": "climate", "name": "Bedroom", "entity": "climate.hvac", "color": "orange"},
        {"id": "st2", "type": "alarm", "name": "Alarm", "entity": "alarm_control_panel.security", "icon": "shield-home", "color": "teal"},
        {"id": "st3", "type": "group", "name": "Windows", "icon": "window-closed-variant", "color": "indigo",
         "entities": [{"entity": "cover.kitchen_window", "name": "Kitchen"}, {"entity": "cover.hall_window", "name": "Hall"}, {"entity": "cover.living_room_window", "name": "Living room"}]},
    ],
    "actions": [
        {"id": "a1", "type": "light", "name": "Bed light", "entity": "light.bed_light", "icon": "lamp", "color": "yellow", "slider": True},
        {"id": "a2", "type": "light", "name": "Ceiling", "entity": "light.ceiling_lights", "icon": "ceiling-light", "color": "yellow", "slider": True},
        {"id": "a3", "type": "cover", "name": "Garage door", "entity": "cover.garage_door", "icon": "garage", "color": "green", "size": "2x1"},
        {"id": "a4", "type": "group", "name": "Downstairs", "icon": "lightbulb-group", "color": "indigo",
         "entities": [{"entity": "light.kitchen_lights", "name": "Kitchen"}, {"entity": "light.office_rgbw_lights", "name": "Office"}, {"entity": "light.living_room_rgbww_lights", "name": "Living room"}]},
        {"id": "a5", "type": "lock", "name": "Front door", "entity": "lock.front_door", "icon": "lock", "color": "red"},
    ],
    "doorbell": "", "chime": True,
}
NIGHT = {**DEMO, "name": "Night", "title": "Night", "bg": {"type": "gradient", "color": "#141e30", "color2": "#243b55", "angle": 160, "image": "", "text": "light"}}

async def ws_cmds():
    async with aiohttp.ClientSession() as s, s.ws_connect(HA + "/api/websocket") as ws:
        await ws.receive_json(); await ws.send_json({"type": "auth", "access_token": ACCESS}); assert (await ws.receive_json())["type"] == "auth_ok"
        i = 0
        async def cmd(m):
            nonlocal i; i += 1; await ws.send_json({"id": i, **m}); r = await ws.receive_json(); assert r.get("success"), r; return r["result"]
        for lay in (DEMO, NIGHT):
            p = await cmd({"type": "wallpage/save", "layout": lay}); await cmd({"type": "wallpage/generate", "slug": p["slug"]})
        # make the demo more lively: some lights on
        await cmd({"type": "call_service", "domain": "light", "service": "turn_on", "service_data": {"entity_id": "light.bed_light", "brightness_pct": 40}})
        await cmd({"type": "call_service", "domain": "light", "service": "turn_off", "service_data": {"entity_id": ["light.ceiling_lights", "light.office_rgbw_lights"]}})
        await cmd({"type": "call_service", "domain": "cover", "service": "open_cover", "service_data": {"entity_id": "cover.hall_window"}})
        print("pages generated")

asyncio.run(ws_cmds())

# ---- 2. headless Chrome + DevTools
import tempfile; prof = pathlib.Path(tempfile.mkdtemp(prefix="wallpage-shoot-"))   # absolute path, Chrome refuses a relative one
chrome = subprocess.Popen([CHROME, "--headless=new", "--remote-debugging-port=9333", f"--user-data-dir={prof}", "--no-first-run", "--hide-scrollbars", "--window-size=1400,900", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try: targets = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json", timeout=5)); break
    except Exception: time.sleep(0.3)
page = next(t for t in targets if t["type"] == "page")

async def shoot():
    async with aiohttp.ClientSession() as s, s.ws_connect(page["webSocketDebuggerUrl"], max_msg_size=0) as ws:
        n = 0
        async def call(method, **params):
            nonlocal n; n += 1; await ws.send_json({"id": n, "method": method, "params": params})
            while True:
                m = await ws.receive_json()
                if m.get("id") == n: return m.get("result", {})
        async def ev(js):
            r = await call("Runtime.evaluate", expression=js, awaitPromise=True, returnByValue=True)
            if r.get("exceptionDetails"): print("JS error:", r["exceptionDetails"].get("exception", {}).get("description", r["exceptionDetails"]))
            return r.get("result", {}).get("value")
        async def go(url, wait=2.0):
            await call("Page.navigate", url="about:blank"); await asyncio.sleep(0.3)   # a hash-only change would not reload the page
            await call("Page.navigate", url=url); await asyncio.sleep(wait)
        async def size(w, h, scale=2):
            await call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=scale, mobile=False)
        async def snap(name):
            r = await call("Page.captureScreenshot", format="png"); (out / name).write_bytes(base64.b64decode(r["data"])); print("saved", name)
        await call("Page.enable"); await call("Runtime.enable")

        # --- the display page, 480x480
        await size(480, 480, 2)
        await go(f"{HA}/wall/bedside.html", 1.0)
        await snap("page-pair.png")                                     # keypad: no token yet
        await go(f"{HA}/wall/bedside.html#token={ACCESS}", 2.5)
        print("paired:", await ev("!document.getElementById('pair').classList.contains('show')"))
        await snap("page-home.png")
        await ev("document.getElementById('c-st1').click()"); await asyncio.sleep(0.5); await snap("page-thermostat.png")
        await ev("document.querySelector('#ov-heat .back').click(); document.getElementById('c-a4').click()"); await asyncio.sleep(0.5); await snap("page-group.png")
        await ev("document.querySelector('#ov-list .back').click(); document.getElementById('c-st2').click()"); await asyncio.sleep(0.5); await snap("page-alarm.png")
        await ev("document.querySelector('#ov-alarm .back').click(); document.getElementById('c-a1').dispatchEvent(new PointerEvent('pointerdown'))"); await asyncio.sleep(0.8); await snap("page-brightness.png")
        await go(f"{HA}/wall/night.html#token={ACCESS}", 2.5)
        await snap("page-night.png")

        # --- the builder, logged in with the test session
        await size(1400, 900, 1)
        await go(f"{HA}/wallpage_static/icons.json", 1.0)
        tokens = json.dumps({"access_token": ACCESS, "refresh_token": REFRESH, "expires": int(time.time() * 1000) + 1500_000, "expires_in": 1800, "clientId": CLIENT, "hassUrl": HA, "token_type": "Bearer"})
        await ev(f"localStorage.setItem('hassTokens', {json.dumps(tokens)}); 'ok'")
        await go(f"{HA}/wallpage", 6.0)
        deep = "function deep(r,s){const x=r.querySelector&&r.querySelector(s);if(x)return x;for(const e of (r.querySelectorAll?r.querySelectorAll('*'):[])){if(e.shadowRoot){const f=deep(e.shadowRoot,s);if(f)return f;}}return null;}"
        for _ in range(20):
            ok = await ev(deep + "(()=>{const p=deep(document,'wallpage-panel'); return p && p.shadowRoot.querySelector('.page[data-slug=bedside]') ? 'ready' : ''})()")
            if ok: break
            await asyncio.sleep(1)
        print("panel ready:", ok, "| panels:", await ev(deep + "(function(){let n=0;(function walk(r){for(const e of r.querySelectorAll('*')){if(e.tagName==='WALLPAGE-PANEL')n++;if(e.shadowRoot)walk(e.shadowRoot);}})(document);return n})()"))
        print("select:", await ev(deep + "(()=>{const p=deep(document,'wallpage-panel'); p.shadowRoot.querySelector('.page[data-slug=bedside]').click(); return p.slug})()")); await asyncio.sleep(3)
        print("editor cards:", await ev(deep + "deep(document,'wallpage-panel').shadowRoot.querySelectorAll('#editor .card').length"))
        await ev(deep + "(()=>{const p=deep(document,'wallpage-panel'); const t=p.shadowRoot.querySelector('#actions .tile'); t.classList.add('open'); return 'ok'})()"); await asyncio.sleep(0.5)
        await snap("builder.png")
        await ev(deep + "(()=>{const p=deep(document,'wallpage-panel'); p.shadowRoot.querySelector('#pair').click(); return 'ok'})()"); await asyncio.sleep(1.5)
        await snap("builder-pairing.png")

asyncio.run(shoot())
chrome.kill()
import shutil; shutil.rmtree(prof, ignore_errors=True)
print("done")
