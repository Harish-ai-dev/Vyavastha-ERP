"""
Print Theme Registry for Vyavastha / Nomo ERP.
Defines 3 distinct, professional print themes:
1. STANDARD (Vyavastha Standard): Clean, balanced dual-deck slate with subtle emerald accents.
2. CLASSIC (Nexa Classic): High-precision corporate navy and cobalt executive format.
3. MINIMAL (Modern Minimalist): Pure monochrome, refined hairline rules, generous whitespace.
"""

from dataclasses import dataclass
from typing import Dict
from reportlab.lib import colors


@dataclass(frozen=True)
class PrintTheme:
    name: str
    primary: str
    secondary: str
    text_dark: str
    text_muted: str
    border_color: str
    table_header_bg: str
    table_header_text: str
    table_zebra_bg: str
    accent_color: str
    badge_bg: str
    badge_text: str
    heading_font: str = "Helvetica-Bold"
    body_font: str = "Helvetica"
    body_bold_font: str = "Helvetica-Bold"

    @property
    def primary_c(self) -> colors.Color:
        return colors.HexColor(self.primary)

    @property
    def secondary_c(self) -> colors.Color:
        return colors.HexColor(self.secondary)

    @property
    def text_dark_c(self) -> colors.Color:
        return colors.HexColor(self.text_dark)

    @property
    def text_muted_c(self) -> colors.Color:
        return colors.HexColor(self.text_muted)

    @property
    def border_c(self) -> colors.Color:
        return colors.HexColor(self.border_color)

    @property
    def table_header_bg_c(self) -> colors.Color:
        return colors.HexColor(self.table_header_bg)

    @property
    def table_header_text_c(self) -> colors.Color:
        return colors.HexColor(self.table_header_text)

    @property
    def table_zebra_bg_c(self) -> colors.Color:
        return colors.HexColor(self.table_zebra_bg)

    @property
    def accent_c(self) -> colors.Color:
        return colors.HexColor(self.accent_color)


THEME_STANDARD = PrintTheme(
    name="standard",
    primary="#1E293B",          # Slate 800
    secondary="#334155",        # Slate 700
    text_dark="#0F172A",        # Slate 900
    text_muted="#64748B",       # Slate 500
    border_color="#CBD5E1",     # Slate 300
    table_header_bg="#1E293B",  # Slate 800
    table_header_text="#FFFFFF",
    table_zebra_bg="#F8FAFC",   # Slate 50
    accent_color="#059669",     # Emerald 600
    badge_bg="#E2E8F0",         # Slate 200
    badge_text="#0F172A",
)

THEME_CLASSIC = PrintTheme(
    name="classic",
    primary="#1E3A8A",          # Blue 900
    secondary="#1D4ED8",        # Blue 700
    text_dark="#0F172A",
    text_muted="#475569",       # Slate 600
    border_color="#93C5FD",     # Blue 300
    table_header_bg="#1E3A8A",  # Navy
    table_header_text="#FFFFFF",
    table_zebra_bg="#F0F9FF",   # Sky 50
    accent_color="#2563EB",     # Blue 600
    badge_bg="#DBEAFE",         # Blue 100
    badge_text="#1E3A8A",
)

THEME_MINIMAL = PrintTheme(
    name="minimal",
    primary="#18181B",          # Zinc 900
    secondary="#27272A",        # Zinc 800
    text_dark="#18181B",
    text_muted="#71717A",       # Zinc 500
    border_color="#E4E4E7",     # Zinc 200
    table_header_bg="#27272A",  # Zinc 800
    table_header_text="#FFFFFF",
    table_zebra_bg="#FAFAFA",   # Zinc 50
    accent_color="#09090B",     # Zinc 950
    badge_bg="#F4F4F5",         # Zinc 100
    badge_text="#18181B",
)

_THEMES: Dict[str, PrintTheme] = {
    "standard": THEME_STANDARD,
    "vyavastha": THEME_STANDARD,
    "classic": THEME_CLASSIC,
    "nexa": THEME_CLASSIC,
    "minimal": THEME_MINIMAL,
    "modern": THEME_MINIMAL,
}


def get_theme(theme_name: str = "standard") -> PrintTheme:
    """Resolves one of the 3 supported themes. Defaults to 'standard'."""
    key = str(theme_name or "standard").strip().lower()
    return _THEMES.get(key, THEME_STANDARD)


__all__ = [
    "PrintTheme",
    "THEME_STANDARD",
    "THEME_CLASSIC",
    "THEME_MINIMAL",
    "get_theme",
]
