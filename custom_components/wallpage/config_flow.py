"""Config flow for Fast Shelly Wall Dashboard: a single instance, nothing to ask."""

from __future__ import annotations

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN


class WallPageConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle the (trivial) config flow."""

    VERSION = 1

    async def async_step_user(self, user_input: dict | None = None) -> ConfigFlowResult:
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title="Fast Shelly Wall Dashboard", data={})
        return self.async_show_form(step_id="user")
