"""Constants for the Fast Shelly Wall Dashboard integration (domain wallpage)."""

DOMAIN = "wallpage"
VERSION = "0.1.3"

STORAGE_KEY = "wallpage.pages"
STORAGE_VERSION = 1

PANEL_URL_PATH = "wallpage"          # sidebar: /wallpage
STATIC_URL = "/wallpage_static"      # builder assets (panel.js, icons.json)
PAGES_URL = "/wall"            # generated pages: /wall/<slug>.html
PAGES_DIR = ("www", "wallpage")      # relative to the config directory

PAIR_CODE_TTL = 600                  # seconds a pairing code stays valid
PAIR_MAX_FAILURES = 20               # wrong codes per 10 minutes before the endpoint locks

TOKEN_DAYS = 3650                    # lifetime of a page's access token

THEMES = ("pastel", "shelly", "dark", "light")
TILE_TYPES = ("light", "switch", "button", "climate", "alarm", "sensor", "group", "camera", "cover", "lock")

TILE_SIZES = ("1x1", "2x1", "1x2", "2x2")   # columns x rows an action tile spans
