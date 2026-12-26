#!/usr/bin/env python3
"""Validate the marketplace and every plugin stored in this repository.

Covers what `claude plugin validate .` alone misses: missing source directories,
unlisted plugins, name mismatches, missing or outdated changelogs, errors inside
plugins, and (with --base) plugin changes without a new version.
"""
import argparse
import json
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MARKETPLACE = ".claude-plugin/marketplace.json"
MANIFEST = ".claude-plugin/plugin.json"
CHANGELOG = "CHANGELOG.md"
RELEASE = re.compile(r"## \[([^\]\s]+)\] - (\d{4}-\d{2}-\d{2})")


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def claude_validate(path):
    print(f"\n=== claude plugin validate {path} --strict", flush=True)
    return subprocess.run(["claude", "plugin", "validate", path, "--strict"], cwd=ROOT).returncode == 0


def check_entries(entries):
    """Return (errors, plugin directories relative to the root)."""
    errors, dirs = [], []
    for entry in entries:
        name, source = entry["name"], entry["source"]
        if not isinstance(source, str):
            continue  # Remote plugin: its files aren't in this repository.
        path = (ROOT / source).resolve()
        if not path.is_relative_to(ROOT) or not path.is_dir():
            errors.append(f"{name}: source directory does not exist: {source}")
            continue
        dirs.append(path.relative_to(ROOT).as_posix())
        manifest = path / MANIFEST
        if not manifest.is_file():
            errors.append(f"{name}: missing {MANIFEST}")
            continue
        manifest_name = json.loads(manifest.read_text()).get("name")
        if manifest_name != name:
            errors.append(f"{name}: plugin.json has a different name: {manifest_name}")
        if "version" in entry:
            errors.append(f"{name}: set version only in plugin.json, not in the marketplace entry")
    for path in sorted((ROOT / "plugins").glob("*/")):
        if path.relative_to(ROOT).as_posix() not in dirs:
            errors.append(f"plugins/{path.name}: not listed in {MARKETPLACE}")
    return errors, dirs


def is_date(text):
    try:
        date.fromisoformat(text)
    except ValueError:
        return False
    return True


def changelog_errors(text, version):
    """Check that every release has a date and notes, and that `version` is the newest."""
    errors, versions = [], []
    for section in re.split(r"^(?=## )", text, flags=re.MULTILINE)[1:]:
        heading, _, notes = section.partition("\n")
        match = RELEASE.fullmatch(heading.strip())
        if not match or not is_date(match[2]):
            errors.append(f"expected '## [version] - YYYY-MM-DD', found '{heading.strip()}'")
            continue
        if match[1] in versions:
            errors.append(f"version {match[1]} is listed twice")
        versions.append(match[1])
        if not any(line.strip() and not line.startswith("#") for line in notes.splitlines()):
            errors.append(f"version {match[1]} has no notes")
    if not errors and versions[:1] != [version]:
        newest = versions[0] if versions else "missing"
        errors.append(f"the first entry must be version {version}, as in plugin.json, but it is {newest}")
    return errors


def check_changelogs(dirs):
    errors = []
    for directory in dirs:
        manifest, changelog = ROOT / directory / MANIFEST, ROOT / directory / CHANGELOG
        if not manifest.is_file():
            continue  # Already reported.
        version = json.loads(manifest.read_text()).get("version")
        if not version:
            errors.append(f"{directory}: set version in plugin.json")
        elif not changelog.is_file():
            errors.append(f"{directory}: missing {CHANGELOG}")
        else:
            found = changelog_errors(changelog.read_text(encoding="utf-8"), version)
            errors += [f"{directory}/{CHANGELOG}: {error}" for error in found]
    return errors


def check_versions(dirs, base):
    if git("rev-parse", "--verify", f"{base}^{{commit}}").returncode != 0:
        return [f"base revision not found: {base}"]
    errors = []
    for directory in dirs:
        diff = git("diff", "--quiet", f"{base}...HEAD", "--", directory)
        if diff.returncode == 0:
            continue
        if diff.returncode != 1:
            errors.append(f"{directory}: git diff failed: {diff.stderr.strip()}")
            continue
        old = git("show", f"{base}:{directory}/{MANIFEST}")
        manifest = ROOT / directory / MANIFEST
        if old.returncode != 0 or not manifest.is_file():
            continue  # New plugin, or already reported.
        version = json.loads(manifest.read_text()).get("version")
        # A missing version is reported by check_changelogs.
        if version is not None and version == json.loads(old.stdout).get("version"):
            errors.append(f"{directory}: changed, but version is still {version}")
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", help="git revision to compare plugin versions with, such as origin/main")
    args = parser.parse_args()

    if not claude_validate("."):
        return 1
    errors, dirs = check_entries(json.loads((ROOT / MARKETPLACE).read_text())["plugins"])
    errors += [f"{d}: claude plugin validate failed" for d in dirs if not claude_validate(d)]
    errors += check_changelogs(dirs)
    if args.base:
        errors += check_versions(dirs, args.base)

    print()
    for error in errors:
        print(f"ERROR: {error}", file=sys.stderr)
    if not errors:
        print(f"OK: marketplace and {len(dirs)} plugin(s) are valid")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
