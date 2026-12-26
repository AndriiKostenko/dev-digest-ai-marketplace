#!/usr/bin/env python3
"""Validate the marketplace and every plugin stored in this repository.

Covers what `claude plugin validate .` alone misses: missing source directories,
unlisted plugins, name mismatches, missing or outdated changelogs, errors inside
plugins, dependencies outside their version range, use of a plugin that isn't a
dependency, traces of a specific project, shared scripts that differ between plugins, and (with --base) plugin changes without a new version.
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
SEMVER = re.compile(r"\d+\.\d+\.\d+")
# Plugins are public, so they must not depend on one project or computer. The marketplace name itself is fine.
PROJECT_TRACES = re.compile(r"(?i:dev-?digest)(?!-ai-marketplace)|/(?:Users|home)/[\w.-]+/|\.claude/(?:skills|agents)/")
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


def in_caret_range(version, minimum):
    """Whether `version` satisfies `^minimum`. Both are plain x.y.z versions."""
    have, need = (tuple(int(part) for part in text.split(".")) for text in (version, minimum))
    # ^ allows changes after the first nonzero number: ^1.2.3 is 1.x.x, ^0.2.3 is 0.2.x.
    fixed = next((i for i, part in enumerate(need) if part), 2) + 1
    return have >= need and have[:fixed] == need[:fixed]


def check_dependencies(dirs):
    """Claude Code installs a dependency that is outside the range, so check it here."""
    manifests = {}
    for directory in dirs:
        path = ROOT / directory / MANIFEST
        if path.is_file():
            manifest = json.loads(path.read_text())
            manifests[manifest.get("name")] = manifest
    errors = []
    for name, manifest in manifests.items():
        for dependency in manifest.get("dependencies", []):
            if isinstance(dependency, str):
                dependency = {"name": dependency}
            if "marketplace" in dependency:
                continue  # Its version isn't in this repository.
            target, wanted = dependency["name"], dependency.get("version")
            if target not in manifests:
                errors.append(f"{name}: dependency {target} is not in this marketplace")
                continue
            current = manifests[target].get("version", "")
            if wanted is None:
                errors.append(f"{name}: set a version range for {target}, such as ^{current}")
            elif not re.fullmatch(r"\^\d+\.\d+\.\d+", wanted):
                errors.append(f"{name}: write the range for {target} as ^x.y.z, not {wanted}")
            elif not SEMVER.fullmatch(current) or not in_caret_range(current, wanted[1:]):
                errors.append(f"{name}: needs {target} {wanted}, but its version is {current or 'missing'}")
    return errors


def check_content(dirs):
    """Check references to other plugins' skills and agents, and look for traces of a specific project."""
    manifests = {}
    for directory in dirs:
        path = ROOT / directory / MANIFEST
        if path.is_file():
            manifest = json.loads(path.read_text())
            manifests[manifest.get("name")] = (directory, manifest)
    reference = re.compile(rf"\b({'|'.join(re.escape(name) for name in manifests)}):([a-z][a-z0-9-]*)")
    errors = []
    for name, (directory, manifest) in manifests.items():
        declared = {d if isinstance(d, str) else d["name"] for d in manifest.get("dependencies", [])}
        for path in sorted((ROOT / directory).rglob("*")):
            if not path.is_file() or path.name == CHANGELOG:
                continue  # A changelog may name what was removed.
            try:
                lines = path.read_text(encoding="utf-8").splitlines()
            except UnicodeDecodeError:
                continue  # Not a text file.
            for number, line in enumerate(lines, 1):
                place = f"{path.relative_to(ROOT)}:{number}"
                for match in PROJECT_TRACES.finditer(line):
                    errors.append(f"{place}: remove the project-specific '{match[0]}'")
                for target, component in reference.findall(line):
                    source = ROOT / manifests[target][0]
                    if target != name and target not in declared:
                        errors.append(f"{place}: uses {target}, which isn't in the dependencies of {name}")
                    if not any((source / p).exists() for p in (f"skills/{component}", f"agents/{component}.md", f"commands/{component}.md")):
                        errors.append(f"{place}: {target} has no skill or agent named {component}")
    return errors


def check_shared_scripts(dirs):
    """Plugins can't use each other's files, so each has a copy of these. The copies must match."""
    errors, first = [], {}
    for directory in dirs:
        for path in sorted((ROOT / directory / "scripts/shared").glob("*")):
            original = first.setdefault(path.name, path)
            if path.read_bytes() != original.read_bytes():
                errors.append(f"{path.relative_to(ROOT)}: differs from {original.relative_to(ROOT)}")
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
    errors += check_changelogs(dirs) + check_dependencies(dirs) + check_content(dirs) + check_shared_scripts(dirs)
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
