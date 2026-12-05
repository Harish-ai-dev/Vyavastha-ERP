"""
Parties Domain Module.
"""

from modules.parties.models import Party
from modules.parties.router import router

__all__ = ["Party", "router"]
