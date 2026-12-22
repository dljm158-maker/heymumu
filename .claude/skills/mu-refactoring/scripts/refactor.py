"""Move an MVC feature folder (controller/model/service/repository) into the hexagonal + clean + DDD layout.

Subcommands:
  plan    --target <feature> [--out plan.json]   Build the move plan and print it. Changes nothing.
  apply   --plan plan.json                       git mv the files, rewrite imports, remove emptied MVC folders.
  check   --out state.json                       Record failing imports and the API route list of backend/main.py.
  compare before.json after.json                 Show what changed between two check results.

Clean-architecture files that already exist are never modified; only untouched /mu-clean skeletons are replaced.
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

MVC_DIRS: dict[str, tuple[str, str, str]] = {
    # MVC folder: (destination folder, old suffix, new suffix)
    "controller": ("adapter/inbound/api/v1/router", "_controller", "_router"),
    "service": ("use_cases/interactors", "_service", "_interactor"),
    "repository": ("adapter/outbound/repositories", "", ""),
}
MODEL_DESTINATIONS: dict[str, tuple[str, str]] = {
    # model kind: (destination folder, suffix replacing "_model")
    "schema": ("adapter/inbound/api/v1/schema", "_schema"),
    "orm": ("adapter/outbound/orm", "_orm"),
    "dto": ("use_cases/dtos", "_dto"),
    "entity": ("domain/entities", "_entity"),
}
KEPT_DIRS = {"strategy", "builder", "handler"}
# A service that imports one of these talks to an outside system (external API, mail, DB) directly,
# so it goes to adapter/outbound as x_adapter.py instead of use_cases/interactors.
EXTERNAL_MODULES = {
    "imaplib", "smtplib", "poplib", "ftplib", "socket", "http", "urllib",
    "requests", "httpx", "aiohttp", "resend", "googlemaps", "supabase", "sqlalchemy",
    "psycopg", "psycopg2", "pymysql", "sqlite3", "redis", "pymongo", "boto3", "openai", "anthropic",
}
OUTBOUND_DIR = "adapter/outbound"
SKIPPED_DIRS = {".git", ".venv", "venv", "__pycache__", "node_modules"}
ROUTER_SKELETON = (
    "from fastapi import APIRouter\n\n"
    "# 요청을 받아 유스케이스를 호출하고 응답을 돌려준다. 주소는 아직 만들지 않았다.\n"
    "router = APIRouter()\n"
)


# ---------- shared helpers ----------

def project_root() -> Path:
    for candidate in Path(__file__).resolve().parents:
        if (candidate / ".git").exists():
            return candidate
    raise ValueError("Project root (.git) not found.")


def git(root: Path, *args: str) -> str:
    result = subprocess.run(["git", *args], cwd=root, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        raise ValueError(f"git {' '.join(args)} failed: {result.stderr.strip()}")
    return result.stdout


def require_clean_git(root: Path) -> None:
    dirty = git(root, "status", "--porcelain").strip()
    if dirty:
        count = len(dirty.splitlines())
        raise ValueError(f"Uncommitted changes in git ({count} entries). Commit or stash them first.")


def module_name(backend: Path, path: Path) -> str:
    parts = list(path.relative_to(backend).with_suffix("").parts)
    if parts[-1] == "__init__":
        parts.pop()
    return ".".join(parts)


def python_files(backend: Path) -> list[Path]:
    return [
        path
        for path in sorted(backend.rglob("*.py"))
        if not any(part in SKIPPED_DIRS or part.startswith(".") for part in path.relative_to(backend).parts)
    ]


def pascal_case(snake: str) -> str:
    return "".join(part[:1].upper() + part[1:] for part in snake.split("_") if part)


def squash(text: str) -> str:
    return "".join(text.split())


def is_skeleton(path: Path) -> bool:
    """True when the file is exactly a /mu-clean skeleton, ignoring whitespace and line breaks."""
    text = path.read_text(encoding="utf-8")
    stem = path.stem
    expected = ROUTER_SKELETON if stem.endswith("_router") else (
        f"class {pascal_case(stem)}:\n\n    def __init__(self):\n        pass\n"
    )
    return squash(text) == squash(expected)


def renamed(stem: str, old_suffix: str, new_suffix: str) -> str:
    if old_suffix and stem.endswith(old_suffix):
        return stem[: -len(old_suffix)] + new_suffix
    return stem


# ---------- plan ----------

def base_names(node: ast.ClassDef) -> set[str]:
    names: set[str] = set()
    for base in node.bases:
        if isinstance(base, ast.Name):
            names.add(base.id)
        elif isinstance(base, ast.Attribute):
            names.add(base.attr)
    return names


def class_kind(node: ast.ClassDef) -> str:
    bases = base_names(node)
    if "BaseModel" in bases:
        return "schema"
    has_table = any(
        isinstance(item, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "__tablename__" for t in item.targets)
        for item in node.body
    )
    if has_table or bases & {"Base", "DeclarativeBase"}:
        return "orm"
    methods = [item for item in node.body if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef))]
    is_dataclass = any(
        (isinstance(d, ast.Name) and d.id == "dataclass")
        or (isinstance(d, ast.Call) and isinstance(d.func, ast.Name) and d.func.id == "dataclass")
        for d in node.decorator_list
    )
    if (is_dataclass or bases & {"NamedTuple", "TypedDict"}) and not methods:
        return "dto"
    return "unknown"


def classify_model(path: Path) -> tuple[str, str]:
    """Return (kind, reason). kind is schema/orm/dto or 'ask' when a person has to decide."""
    try:
        tree = ast.parse(path.read_text(encoding="utf-8"))
    except (SyntaxError, UnicodeDecodeError) as error:
        return "ask", f"파싱 실패: {error}"
    classes = [node for node in tree.body if isinstance(node, ast.ClassDef)]
    if not classes:
        return "ask", "클래스가 없음"
    kinds = {class_kind(node) for node in classes}
    names = ", ".join(node.name for node in classes)
    if kinds == {"schema"}:
        return "schema", f"Pydantic 요청·응답 양식 ({names})"
    if kinds == {"orm"}:
        return "orm", f"DB 테이블 클래스 ({names})"
    if kinds == {"dto"}:
        return "dto", f"메서드 없이 값만 전달하는 클래스 ({names})"
    hint = "메서드가 있어 entity 후보" if kinds == {"unknown"} else f"종류가 섞임 {sorted(kinds)}"
    return "ask", f"애매함: {hint} ({names})"


def external_imports(path: Path) -> list[str]:
    """Top-level names of outside-system libraries the file imports (see EXTERNAL_MODULES)."""
    try:
        tree = ast.parse(path.read_text(encoding="utf-8"))
    except (SyntaxError, UnicodeDecodeError):
        return []
    found: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            found.update(alias.name.split(".")[0] for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            found.add(node.module.split(".")[0])
    return sorted(found & EXTERNAL_MODULES)


def build_plan(root: Path, target: Path) -> dict[str, object]:
    entries: list[dict[str, str]] = []
    claimed: set[Path] = set()

    def add(src: Path, dest_dir: str, stem: str, reason: str, action: str = "move") -> None:
        dest = target / dest_dir / f"{stem}.py"
        if action == "move":
            if dest in claimed:
                action, reason = "skip", f"같은 새 경로를 다른 파일이 이미 씀 / {reason}"
            elif dest.exists():
                if is_skeleton(dest):
                    action = "replace"
                    reason = f"{reason} / 기존 /mu-clean 뼈대를 교체"
                else:
                    action = "skip"
                    reason = f"새 경로에 코드가 있는 파일이 있음 / {reason}"
            claimed.add(dest)
        entries.append({
            "src": src.relative_to(root).as_posix(),
            "dest": dest.relative_to(root).as_posix(),
            "action": action,
            "reason": reason,
        })

    for folder, (dest_dir, old_suffix, new_suffix) in MVC_DIRS.items():
        for src in sorted((target / folder).glob("*.py")) if (target / folder).is_dir() else []:
            if src.name == "__init__.py":
                continue
            outside = external_imports(src) if folder == "service" else []
            if outside:
                add(src, OUTBOUND_DIR, renamed(src.stem, old_suffix, "_adapter"),
                    f"외부 연결({', '.join(outside)}) → {OUTBOUND_DIR}")
                continue
            add(src, dest_dir, renamed(src.stem, old_suffix, new_suffix), f"{folder} → {dest_dir}")

    model_dir = target / "model"
    for src in sorted(model_dir.glob("*.py")) if model_dir.is_dir() else []:
        if src.name == "__init__.py":
            continue
        kind, reason = classify_model(src)
        if kind == "ask":
            entries.append({"src": src.relative_to(root).as_posix(), "dest": "", "action": "ask", "reason": reason})
            continue
        dest_dir, suffix = MODEL_DESTINATIONS[kind]
        add(src, dest_dir, renamed(src.stem, "_model", suffix), reason)

    nested = sorted(
        path.relative_to(root).as_posix()
        for path in target.rglob("*")
        if path.is_dir() and path.name in {*MVC_DIRS, "model"} and path.parent != target
        and not any(part in SKIPPED_DIRS for part in path.parts)
    )
    kept = sorted(path.relative_to(root).as_posix() for path in target.iterdir() if path.is_dir() and path.name in KEPT_DIRS)
    return {"target": target.relative_to(root).as_posix(), "entries": entries, "nested_mvc": nested, "kept_dirs": kept}


def print_plan(plan: dict[str, object]) -> None:
    entries = plan["entries"]
    assert isinstance(entries, list)
    print(f"Target: {plan['target']}\n")
    print("| 원래 경로 | 새 경로 | 처리 | 이유 |")
    print("|---|---|---|---|")
    for entry in entries:
        print(f"| {entry['src']} | {entry['dest'] or '(결정 필요)'} | {entry['action']} | {entry['reason']} |")
    replaced = [entry["dest"] for entry in entries if entry["action"] == "replace"]
    print("\n교체할 뼈대:" if replaced else "\n교체할 뼈대: 없음")
    for dest in replaced:
        print(f"  - {dest}")
    if plan["nested_mvc"]:
        print("\n이번에 처리하지 않는 하위 MVC 폴더:", ", ".join(plan["nested_mvc"]))  # type: ignore[arg-type]
    if plan["kept_dirs"]:
        print("그대로 두는 패턴 폴더:", ", ".join(plan["kept_dirs"]))  # type: ignore[arg-type]


# ---------- apply ----------

def resolve_relative(module: str, is_package: bool, node: ast.ImportFrom) -> str | None:
    parts = module.split(".") if module else []
    package = parts if is_package else parts[:-1]
    if node.level - 1 > len(package):
        return None
    base = package[: len(package) - (node.level - 1)]
    return ".".join([*base, *(node.module.split(".") if node.module else [])])


def rewrite_source(text: str, module: str, new_module: str, is_package: bool, mapping: dict[str, str]) -> str:
    """Turn relative imports that are affected by the move into absolute ones, then rewrite dotted module paths."""
    moved_self = module != new_module
    try:
        tree = ast.parse(text)
    except SyntaxError:
        tree = None
    if tree is not None:
        lines = text.splitlines(keepends=True)
        offsets = [0]
        for line in lines:
            offsets.append(offsets[-1] + len(line))
        edits: list[tuple[int, int, str]] = []
        for node in ast.walk(tree):
            if not isinstance(node, ast.ImportFrom) or node.level == 0 or node.end_lineno is None:
                continue
            absolute = resolve_relative(module, is_package, node)
            if absolute is None:
                continue
            names = ", ".join(f"{a.name} as {a.asname}" if a.asname else a.name for a in node.names)
            if node.module is None:
                if len(node.names) != 1:
                    continue
                alias = node.names[0]
                full = f"{absolute}.{alias.name}"
                if full not in mapping and not moved_self:
                    continue
                target_module = mapping.get(full, full)
                parent, leaf = target_module.rsplit(".", 1)
                replacement = f"from {parent} import {leaf} as {alias.asname or alias.name}"
            else:
                if absolute not in mapping and not moved_self:
                    continue
                replacement = f"from {mapping.get(absolute, absolute)} import {names}"
            start = offsets[node.lineno - 1] + node.col_offset
            end = offsets[node.end_lineno - 1] + (node.end_col_offset or 0)
            edits.append((start, end, replacement))
        for start, end, replacement in sorted(edits, reverse=True):
            text = text[:start] + replacement + text[end:]
    for old in sorted(mapping, key=len, reverse=True):
        pattern = re.compile(r"(?<![\w.])(backend\.)?" + re.escape(old) + r"(?![\w])")
        text = pattern.sub(lambda match: (match.group(1) or "") + mapping[old], text)
    return text


def apply_plan(root: Path, plan_path: Path) -> int:
    require_clean_git(root)
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    entries: list[dict[str, str]] = plan["entries"]
    pending = [entry["src"] for entry in entries if entry["action"] == "ask"]
    if pending:
        raise ValueError(f"Undecided files in plan (set action to move/skip first): {', '.join(pending)}")
    backend = root / "backend"
    target = root / plan["target"]

    moves = [entry for entry in entries if entry["action"] in {"move", "replace"}]
    for entry in moves:
        dest = root / entry["dest"]
        if entry["action"] == "replace" and not is_skeleton(dest):
            raise ValueError(f"No longer a skeleton, refusing to replace: {entry['dest']}")
        if entry["action"] == "move" and dest.exists():
            raise ValueError(f"Destination appeared since planning: {entry['dest']}")

    path_map = {root / entry["src"]: root / entry["dest"] for entry in moves}
    mapping = {module_name(backend, src): module_name(backend, dest) for src, dest in path_map.items()}

    # Compute every rewritten source from the pre-move layout, then move, then write.
    new_texts: dict[Path, str] = {}
    unreadable: list[str] = []
    for path in python_files(backend):
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            unreadable.append(path.relative_to(root).as_posix())
            continue
        old_module = module_name(backend, path)
        new_path = path_map.get(path, path)
        rewritten = rewrite_source(text, old_module, module_name(backend, new_path), path.name == "__init__.py", mapping)
        if rewritten != text:
            new_texts[new_path] = rewritten

    file_refs: list[str] = []
    for src, dest in path_map.items():
        depth_change = len(dest.relative_to(target).parts) - len(src.relative_to(target).parts)
        for number, line in enumerate(src.read_text(encoding="utf-8").splitlines(), 1):
            if "__file__" in line:
                file_refs.append(f"{dest.relative_to(root).as_posix()}:{number} (폴더 깊이 +{depth_change}) {line.strip()}")

    for entry in moves:
        dest = root / entry["dest"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        # every folder from the feature folder down to the new file is a package (adapter/, adapter/inbound/, ...)
        folder = dest.parent
        while folder.is_relative_to(target):
            init = folder / "__init__.py"
            if not init.exists():
                init.write_text("", encoding="utf-8")
            if folder == target:
                break
            folder = folder.parent
        if entry["action"] == "replace":
            tracked = git(root, "ls-files", entry["dest"]).strip()
            if tracked:
                git(root, "rm", "-q", entry["dest"])
            else:
                dest.unlink()
        git(root, "mv", entry["src"], entry["dest"])
    for path, text in new_texts.items():
        with path.open("w", encoding="utf-8", newline="\n") as handle:
            handle.write(text)

    removed, kept = [], []
    for folder in [*MVC_DIRS, "model"]:
        directory = target / folder
        if not directory.is_dir():
            continue
        leftovers = [p.name for p in directory.iterdir() if p.name not in {"__init__.py", "__pycache__"}]
        if leftovers:
            kept.append(f"{directory.relative_to(root).as_posix()} (남은 파일: {', '.join(sorted(leftovers))})")
            continue
        init = directory / "__init__.py"
        if init.exists() and init.read_text(encoding="utf-8").strip():
            kept.append(f"{directory.relative_to(root).as_posix()} (__init__.py에 코드가 있어 지우지 않음)")
            continue
        if init.exists():
            if git(root, "ls-files", init.relative_to(root).as_posix()).strip():
                git(root, "rm", "-q", init.relative_to(root).as_posix())
            else:
                init.unlink()
        shutil.rmtree(directory / "__pycache__", ignore_errors=True)
        if directory.exists():  # git rm may already have removed the emptied folder
            directory.rmdir()
        removed.append(directory.relative_to(root).as_posix())

    print(f"Target: {plan['target']}")
    for entry in moves:
        print(f"MOVED    {entry['src']} -> {entry['dest']}" + (" (뼈대 교체)" if entry["action"] == "replace" else ""))
    for entry in entries:
        if entry["action"] == "skip":
            print(f"SKIPPED  {entry['src']} ({entry['reason']})")
    for path in sorted(new_texts):
        print(f"REWROTE  {path.relative_to(root).as_posix()}")
    for ref in file_refs:
        print(f"CHECK    __file__ {ref}")
    for path in unreadable:
        print(f"UNREAD   {path} (UTF-8 아님, import 수정 못 함)")
    for path in removed:
        print(f"REMOVED  {path}")
    for path in kept:
        print(f"KEPT     {path}")
    print(f"Done: {len(moves)} moved, {sum(e['action'] == 'skip' for e in entries)} skipped, {len(new_texts)} files rewritten.")
    return 0


# ---------- check / compare ----------

ROUTES_SNIPPET = """
import json, sys
sys.path.insert(0, '.')
from main import app
paths = app.openapi().get("paths", {})
routes = sorted(f"{method.upper()} {path}" for path, ops in paths.items() for method in ops)
print(json.dumps(routes))
"""


def check(root: Path, out: Path) -> int:
    backend = root / "backend"
    failures: dict[str, str] = {}
    for path in python_files(backend):
        if path.name == "__init__.py":
            continue
        module = module_name(backend, path)
        result = subprocess.run(
            [sys.executable, "-c", f"import importlib; importlib.import_module({module!r})"],
            cwd=backend, capture_output=True, text=True, encoding="utf-8", timeout=120,
        )
        if result.returncode != 0:
            last = (result.stderr.strip().splitlines() or ["?"])[-1]
            failures[module] = last
    result = subprocess.run(
        [sys.executable, "-c", ROUTES_SNIPPET], cwd=backend, capture_output=True, text=True, encoding="utf-8", timeout=120,
    )
    state: dict[str, object] = {"import_failures": failures}
    if result.returncode == 0:
        state["routes"] = json.loads(result.stdout.strip().splitlines()[-1])
    else:
        state["routes"] = None
        state["main_error"] = (result.stderr.strip().splitlines() or ["?"])[-1]
    for cache in backend.rglob("__pycache__"):
        shutil.rmtree(cache, ignore_errors=True)
    out.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    routes = state["routes"]
    print(f"import failures: {len(failures)}, main.py: {'OK, ' + str(len(routes)) + ' routes' if isinstance(routes, list) else 'FAIL ' + str(state.get('main_error'))}")
    print(f"saved: {out}")
    return 0


def compare(before_path: Path, after_path: Path) -> int:
    before = json.loads(before_path.read_text(encoding="utf-8"))
    after = json.loads(after_path.read_text(encoding="utf-8"))
    b_fail, a_fail = before["import_failures"], after["import_failures"]
    for module in sorted(set(a_fail) - set(b_fail)):
        print(f"NEW FAIL   {module}: {a_fail[module]}")
    for module in sorted(set(b_fail) - set(a_fail)):
        print(f"FIXED      {module}")
    print(f"import failures: before {len(b_fail)}, after {len(a_fail)}")
    b_routes, a_routes = before["routes"], after["routes"]
    if b_routes is None or a_routes is None:
        print(f"routes: cannot compare (main.py before: {before.get('main_error', 'OK')}, after: {after.get('main_error', 'OK')})")
    elif b_routes == a_routes:
        print(f"routes: identical ({len(a_routes)})")
    else:
        for route in sorted(set(b_routes) - set(a_routes)):
            print(f"ROUTE GONE {route}")
        for route in sorted(set(a_routes) - set(b_routes)):
            print(f"ROUTE NEW  {route}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    plan_parser = sub.add_parser("plan")
    plan_parser.add_argument("--target", required=True)
    plan_parser.add_argument("--out", type=Path)
    apply_parser = sub.add_parser("apply")
    apply_parser.add_argument("--plan", type=Path, required=True)
    check_parser = sub.add_parser("check")
    check_parser.add_argument("--out", type=Path, required=True)
    compare_parser = sub.add_parser("compare")
    compare_parser.add_argument("before", type=Path)
    compare_parser.add_argument("after", type=Path)
    args = parser.parse_args()
    try:
        root = project_root()
        if args.command == "plan":
            require_clean_git(root)
            target = (root / args.target).resolve()
            backend = (root / "backend").resolve()
            if not target.is_dir() or not target.is_relative_to(backend) or target == backend:
                raise ValueError(f"Target must be an existing folder inside backend/: {args.target}")
            plan = build_plan(root, target)
            out = args.out or Path(tempfile.gettempdir()) / f"mu_refactoring_{target.name}.json"
            out.write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
            print_plan(plan)
            print(f"\nplan saved: {out}")
            return 0
        if args.command == "apply":
            return apply_plan(root, args.plan)
        if args.command == "check":
            return check(root, args.out)
        return compare(args.before, args.after)
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
