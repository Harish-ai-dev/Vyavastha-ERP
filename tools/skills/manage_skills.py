"""
CLI Tool to inspect, search, and manage available Agent Skills across the system.
"""

import sys
import argparse
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
SKILLS_DIR = ROOT_DIR / ".agents" / "skills"


def list_skills():
    if not SKILLS_DIR.exists():
        print("No skills directory found at .agents/skills")
        return
    skills = [d.name for d in SKILLS_DIR.iterdir() if d.is_dir()]
    print(f"Total skills available: {len(skills)}")
    for s in sorted(skills):
        print(f" - {s}")


def search_skills(query: str):
    if not SKILLS_DIR.exists():
        print("No skills directory found at .agents/skills")
        return
    query_lower = query.lower()
    matches = []
    for d in SKILLS_DIR.iterdir():
        if d.is_dir() and query_lower in d.name.lower():
            matches.append(d.name)
    print(f"Found {len(matches)} matching skills for '{query}':")
    for m in sorted(matches):
        print(f" * {m}")


def main():
    parser = argparse.ArgumentParser(description="Agent Skills Manager")
    parser.add_argument("--list", action="store_true", help="List all skills")
    parser.add_argument("--search", type=str, help="Search skills by keyword")
    args = parser.parse_args()

    if args.list:
        list_skills()
    elif args.search:
        search_skills(args.search)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
