"""Scaffold the hexagonal + clean + DDD package layout into a feature folder under backend/spokes.

The pattern comes from backend/spokes/workspace/{titanic,seoul} and backend/spokes/guest/persona.
Creates missing folders, empty __init__.py files and default-class skeleton files only;
existing files are never modified, moved or deleted.
tests/ is created only with --with-tests; data/ is never created.
"""

from __future__ import annotations

import argparse
import ast
import re
import sys
from pathlib import Path

# Package folders created under the target, relative to it.
LAYOUT: tuple[str, ...] = (
    "adapter/inbound/agent",
    "adapter/inbound/api/v1/presenters",
    "adapter/inbound/api/v1/router",
    "adapter/inbound/api/v1/schema",
    "adapter/inbound/api/v1/view_models",
    "adapter/outbound/mappers",
    "adapter/outbound/orm",
    "adapter/outbound/repositories",
    "domain/constants",
    "domain/entities",
    "domain/vos",
    "use_cases/dtos",
    "use_cases/interactors",
    "use_cases/ports",
)

# Created only with --with-tests. Without it, an existing tests/ folder is left exactly as it is.
TESTS_DIR = "tests"

# Skeleton files per folder. "{f}" is the feature folder name. Router files hold an APIRouter, others a default class.
FILES: dict[str, tuple[str, ...]] = {
    "adapter/inbound/agent": ("{f}_agent_controller.py", "{f}_agent_presenter.py", "{f}_intent_keywords.py"),
    "adapter/inbound/api/v1/presenters": ("{f}_presenter.py",),
    "adapter/inbound/api/v1/router": ("{f}_router.py",),
    "adapter/inbound/api/v1/schema": ("{f}_schema.py",),
    "adapter/inbound/api/v1/view_models": ("{f}_view_model.py",),
    "adapter/outbound/mappers": ("{f}_mapper.py",),
    "adapter/outbound/orm": ("{f}_orm.py",),
    "adapter/outbound/repositories": ("supabase_{f}_repository.py",),
    "domain/constants": ("{f}_constant.py",),
    "domain/entities": ("{f}_entity.py",),
    "domain/vos": ("{f}_value_object.py",),
    "use_cases/dtos": ("{f}_input_dto.py", "{f}_output_dto.py"),
    "use_cases/interactors": ("{f}_interactor.py",),
    "use_cases/ports": ("{f}_input_port.py", "{f}_output_port.py", "{f}_repository_port.py"),
}

ROUTER_SOURCE = (
    "from fastapi import APIRouter\n"
    "\n"
    "# 요청을 받아 유스케이스를 호출하고 응답을 돌려준다. 주소는 아직 만들지 않았다.\n"
    "router = APIRouter()\n"
)

SPOKES = Path("backend/spokes")
SKIPPED_DIRS = {".git", ".venv", "venv", "__pycache__", "node_modules"}
# Data folders (and everything below them) hold files, not code, so they never get __init__.py.
NO_PACKAGE_DIRS = {"data"}
SNAKE_CASE = re.compile(r"^[a-z][a-z0-9_]*$")


def is_link(path: Path) -> bool:
    """Symlinks and Windows junctions are refused so writes never escape the project."""
    is_junction = getattr(path, "is_junction", None)
    return path.is_symlink() or bool(is_junction and is_junction())


def is_skipped(name: str) -> bool:
    return name in SKIPPED_DIRS or name.startswith(".")


def project_root() -> Path:
    """Walk up from this script to the folder that contains .git."""
    for candidate in Path(__file__).resolve().parents:
        if (candidate / ".git").exists():
            return candidate
    raise ValueError("Project root (.git) not found; pass --root.")


def resolve_target(root: Path, target: str) -> Path:
    """Accept an existing project-relative folder path, or a folder name that is unique in the project."""
    direct = root / target
    if direct.is_dir():
        candidates = [direct]
    else:
        candidates = [
            path
            for path in root.rglob(target)
            if path.is_dir() and not any(is_skipped(part) for part in path.relative_to(root).parts)
        ]
    if not candidates:
        raise ValueError(f"Target folder not found (create it first): {target}")
    if len(candidates) > 1:
        listed = ", ".join(str(path.relative_to(root)) for path in candidates)
        raise ValueError(f"Target name is ambiguous ({listed}); pass a project-relative path.")
    resolved = candidates[0].resolve(strict=True)
    spokes = (root / SPOKES).resolve()
    if is_link(candidates[0]) or not resolved.is_relative_to(spokes) or resolved == spokes:
        raise ValueError(f"Target must be a real folder inside {SPOKES.as_posix()}: {target}")
    if not SNAKE_CASE.match(resolved.name):
        raise ValueError(f"Feature folder name must be snake_case English: {resolved.name}")
    return resolved


def pascal_case(snake: str) -> str:
    return "".join(part[:1].upper() + part[1:] for part in snake.split("_") if part)


def skeleton_source(file_name: str) -> str:
    stem = Path(file_name).stem
    if stem.endswith("_router"):
        return ROUTER_SOURCE
    return f"class {pascal_case(stem)}:\n\n    def __init__(self):\n        pass\n"


def package_dirs(spokes: Path, target: Path, with_tests: bool = False) -> list[Path]:
    """Every folder below backend/spokes down to the target, the layout folders and existing subfolders, parents first.

    Folders named in NO_PACKAGE_DIRS and everything below them are left out.
    tests/ and everything below it is included only when with_tests is set.
    """
    directories: list[Path] = []

    def add(directory: Path) -> None:
        if directory not in directories:
            directories.append(directory)

    current = spokes
    for part in target.relative_to(spokes).parts:
        current = current / part
        add(current)
    for relative in (*LAYOUT, TESTS_DIR) if with_tests else LAYOUT:
        current = target
        for part in Path(relative).parts:
            current = current / part
            add(current)
    for existing in sorted(target.rglob("*")):
        relative_parts = existing.relative_to(target).parts
        if (
            existing.is_dir()
            and not is_link(existing)
            and not any(is_skipped(part) or part in NO_PACKAGE_DIRS for part in relative_parts)
            and (with_tests or relative_parts[0] != TESTS_DIR)
        ):
            add(existing)
    return directories


def empty_tests_dir(target: Path) -> bool:
    """True when target/tests exists but holds nothing besides __init__.py and __pycache__."""
    tests = target / TESTS_DIR
    return tests.is_dir() and not any(p.name not in {"__init__.py", "__pycache__"} for p in tests.iterdir())


def scaffold(spokes: Path, target: Path, with_tests: bool = False) -> tuple[list[Path], list[Path]]:
    created: list[Path] = []
    skipped: list[Path] = []
    feature = target.name

    directories = package_dirs(spokes, target, with_tests)
    plan: dict[Path, str] = {directory / "__init__.py": "" for directory in directories}
    for relative, names in FILES.items():
        for name in names:
            file_name = name.format(f=feature)
            plan[target / relative / file_name] = skeleton_source(file_name)

    # Validate everything before touching the filesystem.
    for directory in directories:
        if is_link(directory) or (directory.exists() and not directory.is_dir()):
            raise ValueError(f"Directory conflict: {directory}")
    for path, source in plan.items():
        if is_link(path) or (path.exists() and not path.is_file()):
            raise ValueError(f"File conflict: {path}")
        ast.parse(source, filename=str(path))

    for directory in directories:
        directory.mkdir(exist_ok=True)
    for path, source in plan.items():
        if path.exists():
            skipped.append(path)
            continue
        # Exclusive creation: never truncate an existing file.
        try:
            with path.open("x", encoding="utf-8", newline="\n") as handle:
                handle.write(source)
            created.append(path)
        except FileExistsError:
            if is_link(path) or not path.is_file():
                raise ValueError(f"File conflict: {path}")
            skipped.append(path)
    return created, skipped


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", required=True, help="Existing feature folder under backend/spokes (path or unique name)")
    parser.add_argument("--root", type=Path, help="Explicit project root (optional for standalone testing)")
    parser.add_argument("--with-tests", action="store_true", help="Also create tests/ with an empty __init__.py")
    args = parser.parse_args()
    try:
        root = (args.root if args.root is not None else project_root()).resolve(strict=True)
        if not root.is_dir():
            raise ValueError("Project root must be a directory.")
        spokes = (root / SPOKES).resolve(strict=True)
        target = resolve_target(root, args.target)
        had_empty_tests = empty_tests_dir(target)
        created, skipped = scaffold(spokes, target, args.with_tests)
        print(f"Target: {target.relative_to(root).as_posix()}")
        for path in created:
            print(f"CREATED  {path.relative_to(root).as_posix()}")
        for path in skipped:
            print(f"SKIPPED  {path.relative_to(root).as_posix()} (existing file preserved)")
        if had_empty_tests:
            print(f"EMPTY    {(target / TESTS_DIR).relative_to(root).as_posix()} (no test files; left as is)")
        print(f"Done: {len(created)} created, {len(skipped)} preserved.")
        return 0
    except (ValueError, OSError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
