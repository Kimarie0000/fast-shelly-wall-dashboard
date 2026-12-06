"""Fast Shelly Wall Dashboard: HomeKit-style static pages for wall displays, built inside Home Assistant.

A page is one HTML file that talks to the Home Assistant WebSocket API directly
(subscribe to its own entities, call services). Nothing of the normal frontend is
loaded, which is what makes it instant on slow wall displays.
"""

from __future__ import annotations

import logging
import secrets
import time
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import voluptuous as vol
from aiohttp import web

from homeassistant.auth.const import GROUP_ID_USER
from homeassistant.auth.models import TOKEN_TYPE_LONG_LIVED_ACCESS_TOKEN
from homeassistant.components import frontend, websocket_api
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.network import get_url
from homeassistant.helpers.storage import Store

from . import generator
from .const import (
    DOMAIN, PAGES_DIR, PAGES_URL, PAIR_CODE_TTL, PAIR_MAX_FAILURES, PANEL_URL_PATH,
    STATIC_URL, STORAGE_KEY, STORAGE_VERSION, TOKEN_DAYS, VERSION,
)

_LOGGER = logging.getLogger(__name__)


class WallPageData:
    """Everything the integration keeps in memory."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.pages: dict[str, dict[str, Any]] = {}      # slug -> {layout, refresh_token_id, user_id, generated}
        self.codes: dict[str, dict[str, Any]] = {}      # pairing code -> {slug, expires}
        self.failures: list[float] = []                 # timestamps of wrong pairing attempts

    async def load(self) -> None:
        data = await self.store.async_load()
        self.pages = (data or {}).get("pages", {})

    async def save(self) -> None:
        await self.store.async_save({"pages": self.pages})

    def pages_dir(self) -> Path:
        return Path(self.hass.config.path(*PAGES_DIR))

    def page_url(self, slug: str) -> str:
        return f"{PAGES_URL}/{slug}.html"

    def base_url(self) -> str:
        try:
            return get_url(self.hass, prefer_external=False, allow_cloud=False)
        except Exception:  # noqa: BLE001 - no URL configured yet
            return ""

    # ---- files -----------------------------------------------------------------
    async def write_page(self, slug: str, layout: dict) -> str:
        html = generator.render(layout, datetime.now().strftime("%Y-%m-%d %H:%M"))
        path = self.pages_dir() / f"{slug}.html"

        def _write() -> None:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(html, encoding="utf-8")

        await self.hass.async_add_executor_job(_write)
        return str(path)

    async def remove_page_file(self, slug: str) -> None:
        path = self.pages_dir() / f"{slug}.html"

        def _rm() -> None:
            if path.exists():
                path.unlink()

        await self.hass.async_add_executor_job(_rm)

    # ---- auth ------------------------------------------------------------------
    async def ensure_token(self, slug: str) -> str:
        """Make sure the page has its own (non-admin) user and long-lived refresh token; return a fresh access token."""
        page = self.pages[slug]
        auth = self.hass.auth
        refresh = None
        if page.get("refresh_token_id"):
            refresh = auth.async_get_refresh_token(page["refresh_token_id"])
        if refresh is None:
            user = None
            if page.get("user_id"):
                user = await auth.async_get_user(page["user_id"])
            if user is None:
                user = await auth.async_create_user(f"Wall page: {page['layout'].get('name', slug)}", group_ids=[GROUP_ID_USER])
                page["user_id"] = user.id
            refresh = await auth.async_create_refresh_token(
                user, client_name=f"Wall page {slug}", token_type=TOKEN_TYPE_LONG_LIVED_ACCESS_TOKEN,
                access_token_expiration=timedelta(days=TOKEN_DAYS),
            )
            page["refresh_token_id"] = refresh.id
            await self.save()
        return auth.async_create_access_token(refresh)

    async def revoke(self, slug: str, remove_user: bool) -> None:
        page = self.pages.get(slug) or {}
        auth = self.hass.auth
        if page.get("refresh_token_id"):
            refresh = auth.async_get_refresh_token(page["refresh_token_id"])
            if refresh is not None:
                auth.async_remove_refresh_token(refresh)
            page["refresh_token_id"] = None
        if remove_user and page.get("user_id"):
            user = await auth.async_get_user(page["user_id"])
            if user is not None:
                await auth.async_remove_user(user)
            page["user_id"] = None

    # ---- pairing ---------------------------------------------------------------
    def new_code(self, slug: str) -> str:
        now = time.time()
        self.codes = {c: v for c, v in self.codes.items() if v["expires"] > now and v["slug"] != slug}
        code = f"{secrets.randbelow(1_000_000):06d}"
        self.codes[code] = {"slug": slug, "expires": now + PAIR_CODE_TTL}
        return code

    def locked(self) -> bool:
        now = time.time()
        self.failures = [t for t in self.failures if t > now - 600]
        return len(self.failures) >= PAIR_MAX_FAILURES


# ------------------------------------------------------------------------------ setup

async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    data = WallPageData(hass)
    await data.load()
    hass.data[DOMAIN] = data

    www = Path(__file__).parent / "www"
    pages_dir = data.pages_dir()
    await hass.async_add_executor_job(lambda: pages_dir.mkdir(parents=True, exist_ok=True))
    await hass.http.async_register_static_paths([
        StaticPathConfig(STATIC_URL, str(www), cache_headers=False),
        StaticPathConfig(PAGES_URL, str(pages_dir), cache_headers=False),
    ])
    hass.http.register_view(PairView(data))

    frontend.async_register_built_in_panel(
        hass, component_name="custom", sidebar_title="Wall dashboard", sidebar_icon="mdi:wall",
        frontend_url_path=PANEL_URL_PATH, require_admin=True,
        config={"_panel_custom": {"name": "wallpage-panel", "module_url": f"{STATIC_URL}/panel.js?v={VERSION}",
                                  "embed_iframe": False, "trust_external": False}},
    )
    for cmd in (ws_list, ws_save, ws_delete, ws_generate, ws_render, ws_pair_code, ws_revoke, ws_icons):
        websocket_api.async_register_command(hass, cmd)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    frontend.async_remove_panel(hass, PANEL_URL_PATH)
    hass.data.pop(DOMAIN, None)
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Integration removed: revoke every page token and user, keep the files."""
    data = WallPageData(hass)
    await data.load()
    for slug in list(data.pages):
        try:
            await data.revoke(slug, remove_user=True)
        except Exception as err:  # noqa: BLE001
            _LOGGER.warning("Could not revoke the token of page %s: %s", slug, err)
    await data.store.async_remove()


def _data(hass: HomeAssistant) -> WallPageData:
    return hass.data[DOMAIN]


def _public(slug: str, page: dict, data: WallPageData) -> dict:
    return {
        "slug": slug, "layout": page["layout"], "generated": page.get("generated"),
        "url": data.page_url(slug), "base_url": data.base_url(), "has_token": bool(page.get("refresh_token_id")),
    }


# ------------------------------------------------------------------------------ websocket API (admin only)

@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/list"})
@callback
def ws_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    data = _data(hass)
    connection.send_result(msg["id"], {"pages": [_public(s, p, data) for s, p in data.pages.items()], "version": VERSION, "base_url": data.base_url()})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/icons"})
@callback
def ws_icons(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    connection.send_result(msg["id"], {"icons": generator.icons()})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/save", vol.Required("layout"): dict, vol.Optional("slug"): str})
@websocket_api.async_response
async def ws_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    data = _data(hass)
    clean, _ = generator.clean_layout(msg["layout"])
    old = msg.get("slug")
    slug = clean["slug"]
    if old and old != slug and old in data.pages:        # renamed: move the record, drop the old file
        data.pages[slug] = data.pages.pop(old)
        await data.remove_page_file(old)
    page = data.pages.setdefault(slug, {"layout": clean, "refresh_token_id": None, "user_id": None, "generated": None})
    page["layout"] = clean
    await data.save()
    connection.send_result(msg["id"], _public(slug, page, data))


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/delete", vol.Required("slug"): str})
@websocket_api.async_response
async def ws_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    data = _data(hass)
    slug = msg["slug"]
    if slug in data.pages:
        await data.revoke(slug, remove_user=True)
        data.pages.pop(slug)
        await data.remove_page_file(slug)
        await data.save()
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/generate", vol.Required("slug"): str})
@websocket_api.async_response
async def ws_generate(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Write the HTML file of a saved page and make sure it has a user + token."""
    data = _data(hass)
    slug = msg["slug"]
    if slug not in data.pages:
        connection.send_error(msg["id"], "not_found", "Unknown page")
        return
    page = data.pages[slug]
    path = await data.write_page(slug, page["layout"])
    await data.ensure_token(slug)
    page["generated"] = datetime.now().isoformat(timespec="seconds")
    await data.save()
    connection.send_result(msg["id"], {**_public(slug, page, data), "path": path})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/render", vol.Required("layout"): dict})
@callback
def ws_render(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Return the HTML of an unsaved layout, for the live preview in the builder."""
    connection.send_result(msg["id"], {"html": generator.render(msg["layout"], "preview")})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/pair_code", vol.Required("slug"): str})
@websocket_api.async_response
async def ws_pair_code(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """A 6-digit code the display types once; it exchanges it for the page's token."""
    data = _data(hass)
    slug = msg["slug"]
    if slug not in data.pages:
        connection.send_error(msg["id"], "not_found", "Unknown page")
        return
    await data.ensure_token(slug)
    code = data.new_code(slug)
    connection.send_result(msg["id"], {"code": code, "expires_in": PAIR_CODE_TTL, "url": data.base_url() + data.page_url(slug)})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "wallpage/revoke", vol.Required("slug"): str})
@websocket_api.async_response
async def ws_revoke(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Invalidate the page's token (every display using it must pair again)."""
    data = _data(hass)
    if msg["slug"] in data.pages:
        await data.revoke(msg["slug"], remove_user=False)
        await data.save()
    connection.send_result(msg["id"], {"ok": True})


# ------------------------------------------------------------------------------ pairing endpoint (no auth: the display has none yet)

class PairView(HomeAssistantView):
    """POST {"code": "123456"} -> {"token": ..., "url": ...}. Codes live 10 minutes and work once."""

    url = "/api/wallpage/pair"
    name = "api:wallpage:pair"
    requires_auth = False

    def __init__(self, data: WallPageData) -> None:
        self.data = data

    async def post(self, request: web.Request) -> web.Response:
        data = self.data
        if data.locked():
            return self.json_message("Too many wrong codes, try again in 10 minutes", status_code=429)
        try:
            body = await request.json()
            code = str(body.get("code", "")).strip()
        except Exception:  # noqa: BLE001
            return self.json_message("Bad request", status_code=400)
        entry = data.codes.get(code)
        if not entry or entry["expires"] < time.time() or entry["slug"] not in data.pages:
            data.failures.append(time.time())
            return self.json_message("Wrong or expired code", status_code=403)
        data.codes.pop(code, None)
        token = await data.ensure_token(entry["slug"])
        return self.json({"token": token, "slug": entry["slug"]})
