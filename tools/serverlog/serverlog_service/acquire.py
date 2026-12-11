from __future__ import annotations

import argparse
import html
import json
import logging
import os
import pathlib
import re
import shutil
import stat
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
import zlib
from collections.abc import Callable
from typing import Any

from .analysis import parse_run_stats
from .common import ServiceError, ValidationError, atomic_write_json, resolve_inside, sha256_file

ADO = "https://typescript.visualstudio.com/TypeScript/_apis/build/builds"
API = "api-version=7.0"
RETRIES = 3
PROGRESS_EVERY = 25 << 20
MAX_HTTP_RESPONSE_BYTES = 128 << 20
MAX_DOWNLOAD_BYTES = 1 << 30
MAX_ARCHIVE_ENTRIES = 100_000
MAX_ARCHIVE_COMPRESSED_BYTES = 1 << 30
MAX_EXTRACTED_BYTES = 8 << 30
MAX_MEMBER_BYTES = 1 << 30
MAX_CENTRAL_DIRECTORY_BYTES = 64 << 20
ALLOWED_DOWNLOAD_HOSTS = (".visualstudio.com", ".vsblob.visualstudio.com", ".dev.azure.com")
TRUSTED_REPORT_BOT = "typescript-automation[bot]"

log = logging.getLogger("serverlog.acquire")


class ArtifactsIncomplete(ServiceError):
    pass


def parse_issue_ref(ref: str) -> tuple[str, str, int]:
    owner = r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?"
    repo = r"[A-Za-z0-9_.-]+"
    match = re.fullmatch(
        rf"https://github\.com/({owner})/({repo})/issues/(\d+)/?",
        ref,
    )
    if not match:
        match = re.fullmatch(rf"({owner})/({repo})#(\d+)", ref)
    if not match:
        raise ServiceError(f"cannot parse tracking issue reference: {ref}")
    return match.group(1), match.group(2), int(match.group(3))


def parse_group(comment: dict[str, Any]) -> dict[str, Any] | None:
    body = comment.get("body") or ""
    if "Affected repos" not in body:
        return None
    title = re.search(r"<h2>(.*?)</h2>", body, re.S)
    stack = re.search(r"```\r?\n(.*?)```", body, re.S)
    repos = []
    parse_problems: list[str] = []
    sections = re.findall(r"<details>(.*?)</details>", body, re.S)
    if not sections:
        parse_problems.append("no repository detail sections were parsed")
    for index, section in enumerate(sections, start=1):
        repo = re.search(r'<summary><a href="https://github\.com/([^"]+)">', section)
        if not repo:
            parse_problems.append(f"repository section {index} has no GitHub repository link")
            continue
        raw = re.search(r"Raw error text: <code>([^<]+)</code>", section)
        replay = re.search(r"Replay commands: <code>([^<]+)</code>", section)
        sha = re.search(r"reset --hard ([0-9a-f]{40})", section)
        if not raw:
            parse_problems.append(f"{repo.group(1)} has no raw-error artifact path")
        if not replay:
            parse_problems.append(f"{repo.group(1)} has no replay artifact path")
        if not sha:
            parse_problems.append(f"{repo.group(1)} has no pinned repository SHA")
        requests = re.search(r"Last few requests</h4>\s*```json\r?\n(.*?)```", section, re.S)
        steps = re.search(r"Repro steps</h4>\s*```bash\r?\n(.*?)```", section, re.S)
        last_requests = []
        for line in requests.group(1).splitlines() if requests else []:
            if not line.strip():
                continue
            try:
                last_requests.append(json.loads(line))
            except json.JSONDecodeError:
                log.warning("comment %s contains a malformed last-request line", comment.get("html_url"))
        repos.append({
            "repo": repo.group(1),
            "repo_sha": sha.group(1) if sha else None,
            "raw_error": raw.group(1) if raw else None,
            "replay": replay.group(1) if replay else None,
            "last_requests": last_requests,
            "repro_steps": steps.group(1).strip() if steps else None,
        })
    return {
        "comment_id": comment.get("id"),
        "comment_url": comment.get("html_url"),
        "comment_author": (comment.get("user") or {}).get("login"),
        "title": html.unescape(title.group(1).strip()) if title else None,
        "stack": stack.group(1).strip() if stack else None,
        "repos": repos,
        "parse_problems": parse_problems,
    }


def trusted_error_groups(comments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups = []
    for comment in comments:
        if "Affected repos" not in (comment.get("body") or ""):
            continue
        author = (comment.get("user") or {}).get("login")
        if author != TRUSTED_REPORT_BOT:
            log.warning(
                "ignoring Affected repos comment %s from untrusted author %r",
                comment.get("html_url"),
                author,
            )
            continue
        group = parse_group(comment)
        if group:
            groups.append(group)
    return groups


class Client:
    def __init__(
        self,
        *,
        ado_base: str = ADO,
        retries: int = RETRIES,
        sleep: Callable[[float], None] = time.sleep,
    ):
        self.ado_base = ado_base
        self.retries = retries
        self.sleep = sleep

    def gh_json_lines(self, *args: str) -> list[Any]:
        started = time.monotonic()
        log.debug("gh api %s", " ".join(args))
        process = subprocess.run(["gh", "api", *args], capture_output=True, text=True)
        elapsed = time.monotonic() - started
        if process.returncode:
            message = process.stderr.strip()
            log.error("gh api failed (exit %d, %.1fs): %s", process.returncode, elapsed, message)
            raise ServiceError(f"gh api failed: {message}")
        rows = [json.loads(line) for line in process.stdout.splitlines() if line.strip()]
        log.debug("gh api ok: %d rows in %.1fs", len(rows), elapsed)
        return rows

    def get_bytes(
        self,
        url: str,
        *,
        timeout: int = 120,
        max_bytes: int = MAX_HTTP_RESPONSE_BYTES,
    ) -> bytes:
        def operation() -> bytes:
            started = time.monotonic()
            with urllib.request.urlopen(url, timeout=timeout) as response:
                expected = _response_content_length(response)
                if expected is not None and expected > max_bytes:
                    raise ServiceError(
                        f"response advertises {expected} bytes, above the {max_bytes}-byte limit"
                    )
                chunks: list[bytes] = []
                received = 0
                for chunk in iter(lambda: response.read(1 << 20), b""):
                    received += len(chunk)
                    if received > max_bytes:
                        raise ServiceError(
                            f"response exceeded the {max_bytes}-byte streamed limit"
                        )
                    chunks.append(chunk)
                data = b"".join(chunks)
            log.debug("GET %s -> %d bytes in %.1fs", url, len(data), time.monotonic() - started)
            return data

        return self._with_retries(f"GET {url}", operation)

    def get_json(self, path: str) -> Any:
        return json.loads(self.get_bytes(f"{self.ado_base}/{path}"))

    def download(self, name: str, url: str, destination: pathlib.Path) -> dict[str, Any]:
        _validate_download_url(url)

        def operation() -> dict[str, Any]:
            started = time.monotonic()
            received = 0
            next_report = PROGRESS_EVERY
            part = destination.with_suffix(destination.suffix + ".part")
            try:
                with urllib.request.urlopen(url, timeout=300) as response, part.open("wb") as output:
                    expected = _response_content_length(response)
                    if expected is not None and expected > MAX_DOWNLOAD_BYTES:
                        raise ServiceError(
                            f"artifact {name} advertises {expected} bytes, above the "
                            f"{MAX_DOWNLOAD_BYTES}-byte limit"
                        )
                    size = f"{expected / 1e6:.1f} MB" if expected else "size unknown"
                    log.info("downloading %s (%s)", name, size)
                    for chunk in iter(lambda: response.read(1 << 20), b""):
                        output.write(chunk)
                        received += len(chunk)
                        if received > MAX_DOWNLOAD_BYTES:
                            raise ServiceError(
                                f"artifact {name} exceeded the "
                                f"{MAX_DOWNLOAD_BYTES}-byte streamed limit"
                            )
                        if received >= next_report:
                            suffix = f" / {expected / 1e6:.1f} MB" if expected else ""
                            log.info("  %s: %.1f MB%s", name, received / 1e6, suffix)
                            next_report += PROGRESS_EVERY
                    output.flush()
                    os.fsync(output.fileno())
                if expected is not None and received != expected:
                    raise ConnectionError(f"short read: got {received} of {expected} bytes")
                os.replace(part, destination)
            except Exception:
                part.unlink(missing_ok=True)
                raise
            elapsed = time.monotonic() - started
            log.info(
                "downloaded %s: %.1f MB in %.1fs (%.1f MB/s)",
                name,
                received / 1e6,
                elapsed,
                received / 1e6 / max(elapsed, 0.001),
            )
            return {"bytes": received, "seconds": round(elapsed, 1), "cached": False}

        return self._with_retries(f"download {name}", operation)

    def _with_retries(self, description: str, operation: Callable[[], Any]) -> Any:
        for attempt in range(1, self.retries + 1):
            try:
                return operation()
            except urllib.error.HTTPError as exc:
                if exc.code < 500 or attempt == self.retries:
                    level = logging.DEBUG if exc.code == 404 else logging.ERROR
                    log.log(level, "%s: HTTP %d %s", description, exc.code, exc.reason)
                    raise
                log.warning("%s: HTTP %d (attempt %d/%d), retrying", description, exc.code, attempt, self.retries)
            except (urllib.error.URLError, TimeoutError, ConnectionError) as exc:
                if attempt == self.retries:
                    log.error("%s: %s (giving up after %d attempts)", description, exc, self.retries)
                    raise
                log.warning("%s: %s (attempt %d/%d), retrying", description, exc, attempt, self.retries)
            self.sleep(2**attempt)
        raise AssertionError("retry loop exhausted")


def _validate_download_url(url: str) -> None:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "https" or not parsed.hostname:
        raise ServiceError(f"artifact download URL must be HTTPS: {url}")
    if not any(parsed.hostname == suffix[1:] or parsed.hostname.endswith(suffix) for suffix in ALLOWED_DOWNLOAD_HOSTS):
        raise ServiceError(f"unexpected artifact download host: {parsed.hostname}")


def _response_content_length(response: Any) -> int | None:
    value = response.headers.get("Content-Length")
    if value in {None, ""}:
        return None
    try:
        result = int(value)
    except (TypeError, ValueError) as exc:
        raise ServiceError(f"invalid Content-Length: {value!r}") from exc
    if result < 0:
        raise ServiceError(f"invalid Content-Length: {value!r}")
    return result


def safe_extract(
    zip_path: pathlib.Path,
    destination: pathlib.Path,
    expected_root: str,
    *,
    write: bool = True,
) -> int:
    destination = destination.resolve()
    destination.mkdir(parents=True, exist_ok=True)
    compressed_size = zip_path.stat().st_size
    if compressed_size > MAX_DOWNLOAD_BYTES:
        raise zipfile.BadZipFile(
            f"archive is {compressed_size} compressed bytes, above the safety limit"
        )
    _preflight_zip_directory(zip_path)
    with zipfile.ZipFile(zip_path) as archive:
        members = _validated_archive_members(archive, expected_root)
        target = destination / expected_root
        if target.exists() and _extracted_root_matches(target, members):
            bad_member = archive.testzip()
            if bad_member is not None:
                raise zipfile.BadZipFile(
                    f"cached archive member failed CRC validation: {bad_member}"
                )
            return len(members)
        if not write:
            raise zipfile.BadZipFile(
                f"existing extracted root does not match archive: {expected_root}"
            )
        staging = pathlib.Path(
            tempfile.mkdtemp(prefix=f".{expected_root}.staging.", dir=destination)
        )
        backup = destination / f".{expected_root}.backup.{os.getpid()}.{time.time_ns()}"
        try:
            staging_root = staging / expected_root
            extracted_total = 0
            for member in members:
                relative = pathlib.PurePosixPath(member.filename).relative_to(expected_root)
                if not relative.parts:
                    staging_root.mkdir(parents=True, exist_ok=True)
                    continue
                output = staging_root.joinpath(*relative.parts)
                if member.is_dir():
                    output.mkdir(parents=True, exist_ok=True)
                    continue
                output.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(member) as source, output.open("xb") as target_file:
                    member_total = 0
                    while chunk := source.read(1 << 20):
                        member_total += len(chunk)
                        extracted_total += len(chunk)
                        if member_total > min(member.file_size, MAX_MEMBER_BYTES):
                            raise zipfile.BadZipFile(
                                f"archive member exceeded its declared or configured size: "
                                f"{member.filename}"
                            )
                        if extracted_total > MAX_EXTRACTED_BYTES:
                            raise zipfile.BadZipFile(
                                "archive exceeded the total streamed extraction limit"
                            )
                        target_file.write(chunk)
                    if member_total != member.file_size:
                        raise zipfile.BadZipFile(
                            f"archive member size mismatch: {member.filename}"
                        )
            if not _extracted_root_matches(staging_root, members):
                raise zipfile.BadZipFile("staged extraction does not match archive")
            had_target = target.exists()
            if had_target:
                os.replace(target, backup)
            try:
                os.replace(staging_root, target)
            except BaseException:
                if had_target and backup.exists() and not target.exists():
                    os.replace(backup, target)
                raise
            if backup.exists():
                if backup.is_dir():
                    shutil.rmtree(backup)
                else:
                    backup.unlink()
        finally:
            shutil.rmtree(staging, ignore_errors=True)
            if backup.exists() and not target.exists():
                os.replace(backup, target)
        return len(members)


def _preflight_zip_directory(zip_path: pathlib.Path) -> None:
    size = zip_path.stat().st_size
    if size < 22:
        raise zipfile.BadZipFile("archive is too small to contain an EOCD record")
    tail_size = min(size, 22 + 65535)
    with zip_path.open("rb") as source:
        source.seek(size - tail_size)
        tail = source.read(tail_size)
        tail_start = size - tail_size
        candidates: list[int] = []
        cursor = tail.find(b"PK\x05\x06")
        while cursor >= 0:
            if cursor + 22 <= len(tail):
                comment_length = struct.unpack_from("<H", tail, cursor + 20)[0]
                if cursor + 22 + comment_length == len(tail):
                    candidates.append(cursor)
            cursor = tail.find(b"PK\x05\x06", cursor + 1)
        selected = tail.rfind(b"PK\x05\x06")
        if selected < 0 or selected + 22 > len(tail):
            raise zipfile.BadZipFile("archive has no valid terminal EOCD record")
        comment_length = struct.unpack_from("<H", tail, selected + 20)[0]
        if selected + 22 + comment_length != len(tail):
            raise zipfile.BadZipFile("archive EOCD comment length is inconsistent")
        if candidates != [selected]:
            raise zipfile.BadZipFile(
                "archive contains ambiguous terminal EOCD records"
            )
        eocd_offset = tail_start + selected
        record = tail[selected:selected + 22]
        (
            _signature,
            disk_number,
            central_disk,
            disk_entries,
            total_entries,
            central_size,
            central_offset,
            _comment_length,
        ) = struct.unpack("<4s4H2LH", record)
        sentinel = (
            disk_entries == 0xFFFF
            or total_entries == 0xFFFF
            or central_size == 0xFFFFFFFF
            or central_offset == 0xFFFFFFFF
        )
        locator_offset = eocd_offset - 20
        locator = b""
        if locator_offset >= 0:
            source.seek(locator_offset)
            locator = source.read(20)
        has_zip64_locator = len(locator) == 20 and locator[:4] == b"PK\x06\x07"
        if has_zip64_locator:
            _, zip64_disk, zip64_offset, total_disks = struct.unpack(
                "<4sLQL",
                locator,
            )
            if zip64_disk != 0 or total_disks != 1:
                raise zipfile.BadZipFile("multi-disk ZIP64 archives are not allowed")
            if zip64_offset < 0 or zip64_offset > locator_offset - 56:
                raise zipfile.BadZipFile("ZIP64 EOCD offset is outside the archive")
            source.seek(zip64_offset)
            header = source.read(56)
            if len(header) != 56 or header[:4] != b"PK\x06\x06":
                raise zipfile.BadZipFile("ZIP64 EOCD record is missing")
            zip64_size = struct.unpack_from("<Q", header, 4)[0]
            (
                disk_number,
                central_disk,
                disk_entries,
                total_entries,
                central_size,
                central_offset,
            ) = struct.unpack_from("<LLQQQQ", header, 16)
            if (
                central_offset + central_size != zip64_offset
                or zip64_offset + zip64_size + 12 != locator_offset
            ):
                raise zipfile.BadZipFile(
                    "ZIP64 EOCD record is inconsistent with its locator"
                )
            directory_limit = zip64_offset
        else:
            if sentinel:
                raise zipfile.BadZipFile("ZIP64 EOCD locator is missing")
            directory_limit = eocd_offset
            if central_offset + central_size != directory_limit:
                raise zipfile.BadZipFile(
                    "archive central directory is not aligned with the EOCD"
                )
        if disk_number != 0 or central_disk != 0 or disk_entries != total_entries:
            raise zipfile.BadZipFile("multi-disk ZIP archives are not allowed")
        if total_entries > MAX_ARCHIVE_ENTRIES:
            raise zipfile.BadZipFile(
                f"archive declares too many entries: {total_entries}"
            )
        if central_size > MAX_CENTRAL_DIRECTORY_BYTES:
            raise zipfile.BadZipFile(
                f"archive central directory is too large: {central_size} bytes"
            )
        if total_entries and central_size == 0:
            raise zipfile.BadZipFile("archive central directory is empty")
        if central_offset > directory_limit or central_size > directory_limit - central_offset:
            raise zipfile.BadZipFile("archive central directory range is invalid")
        source.seek(central_offset)
        remaining = central_size
        actual_entries = 0
        while remaining:
            if remaining < 46:
                raise zipfile.BadZipFile(
                    "archive central directory record is truncated"
                )
            header = source.read(46)
            if len(header) != 46:
                raise zipfile.BadZipFile(
                    "archive central directory header is truncated"
                )
            if header[:4] != b"PK\x01\x02":
                raise zipfile.BadZipFile(
                    "archive central directory header has an invalid signature"
                )
            filename_length, extra_length, comment_length = struct.unpack_from(
                "<3H",
                header,
                28,
            )
            variable_length = filename_length + extra_length + comment_length
            record_length = 46 + variable_length
            if record_length > remaining:
                raise zipfile.BadZipFile(
                    "archive central directory record is truncated"
                )
            if variable_length:
                source.seek(variable_length, os.SEEK_CUR)
            remaining -= record_length
            actual_entries += 1
            if actual_entries > MAX_ARCHIVE_ENTRIES:
                raise zipfile.BadZipFile(
                    f"archive has too many entries: more than {MAX_ARCHIVE_ENTRIES}"
                )
        if actual_entries != total_entries:
            raise zipfile.BadZipFile(
                "archive central directory entry count does not match the EOCD"
            )


def _validated_archive_members(
    archive: zipfile.ZipFile,
    expected_root: str,
) -> list[zipfile.ZipInfo]:
    members = archive.infolist()
    if not members:
        raise zipfile.BadZipFile("archive is empty")
    if len(members) > MAX_ARCHIVE_ENTRIES:
        raise zipfile.BadZipFile(f"archive has too many entries: {len(members)}")
    compressed_bytes = sum(member.compress_size for member in members)
    if compressed_bytes > MAX_ARCHIVE_COMPRESSED_BYTES:
        raise zipfile.BadZipFile(
            f"archive contains {compressed_bytes} compressed bytes, above the safety limit"
        )
    extracted_bytes = sum(member.file_size for member in members)
    if extracted_bytes > MAX_EXTRACTED_BYTES:
        raise zipfile.BadZipFile(
            f"archive expands to {extracted_bytes} bytes, above the safety limit"
        )
    kinds: dict[pathlib.PurePosixPath, str] = {}
    for member in members:
        if member.file_size > MAX_MEMBER_BYTES:
            raise zipfile.BadZipFile(
                f"archive member is too large: {member.filename} ({member.file_size} bytes)"
            )
        mode = member.external_attr >> 16
        if stat.S_ISLNK(mode):
            raise zipfile.BadZipFile(f"symlink is not allowed: {member.filename}")
        file_type = stat.S_IFMT(mode)
        if file_type not in {0, stat.S_IFREG, stat.S_IFDIR}:
            raise zipfile.BadZipFile(f"special file is not allowed: {member.filename}")
        member_path = pathlib.PurePosixPath(member.filename)
        if (
            not member_path.parts
            or member_path.parts[0] != expected_root
            or member_path.is_absolute()
            or ".." in member_path.parts
        ):
            raise zipfile.BadZipFile(
                f"archive member is outside expected root {expected_root}: {member.filename}"
            )
        kind = "dir" if member.is_dir() else "file"
        previous = kinds.get(member_path)
        if previous is not None:
            raise zipfile.BadZipFile(f"duplicate archive member: {member.filename}")
        kinds[member_path] = kind
    for member_path in kinds:
        for parent in member_path.parents:
            if parent == pathlib.PurePosixPath("."):
                break
            if kinds.get(parent) == "file":
                raise zipfile.BadZipFile(
                    f"archive file/child collision: {parent} and {member_path}"
                )
    return members


def _extracted_root_matches(
    root: pathlib.Path,
    members: list[zipfile.ZipInfo],
) -> bool:
    if not root.is_dir() or root.is_symlink():
        return False
    expected_root = pathlib.PurePosixPath(members[0].filename).parts[0] if members else root.name
    expected_inventory: dict[pathlib.PurePosixPath, str] = {}
    for member in members:
        relative = pathlib.PurePosixPath(member.filename).relative_to(expected_root)
        if not relative.parts:
            continue
        expected_inventory[relative] = "dir" if member.is_dir() else "file"
        for parent in relative.parents:
            if parent == pathlib.PurePosixPath("."):
                break
            expected_inventory.setdefault(parent, "dir")
    actual_inventory: dict[pathlib.PurePosixPath, str] = {}
    pending = [(root, pathlib.PurePosixPath("."))]
    try:
        while pending:
            directory, relative_directory = pending.pop()
            with os.scandir(directory) as entries:
                for entry in entries:
                    relative = (
                        pathlib.PurePosixPath(entry.name)
                        if relative_directory == pathlib.PurePosixPath(".")
                        else relative_directory / entry.name
                    )
                    metadata = entry.stat(follow_symlinks=False)
                    if stat.S_ISDIR(metadata.st_mode):
                        actual_inventory[relative] = "dir"
                        pending.append((pathlib.Path(entry.path), relative))
                    elif stat.S_ISREG(metadata.st_mode):
                        actual_inventory[relative] = "file"
                    else:
                        return False
    except OSError:
        return False
    if actual_inventory != expected_inventory:
        return False
    for member in members:
        relative = pathlib.PurePosixPath(member.filename).relative_to(expected_root)
        if not relative.parts:
            continue
        path = root.joinpath(*relative.parts)
        if member.is_dir():
            if not path.is_dir() or path.is_symlink():
                return False
            continue
        if not path.is_file() or path.is_symlink() or path.stat().st_size != member.file_size:
            return False
        crc = 0
        with path.open("rb") as file:
            for chunk in iter(lambda: file.read(1 << 20), b""):
                crc = zlib.crc32(chunk, crc)
        if crc & 0xFFFFFFFF != member.CRC:
            return False
    return True


def compiler_clone_events(client: Client, build_id: int) -> list[dict[str, str]]:
    try:
        records = client.get_json(f"{build_id}/timeline?{API}").get("records", [])
    except (OSError, ValueError) as exc:
        log.warning("cannot read build timeline for compiler SHA inference: %s", exc)
        return []
    shards = [
        record for record in records
        if record.get("name") == "Run TypeScript on repos"
    ]
    log.info("scanning %d shard logs for the compiler clone time", len(shards))
    events: list[dict[str, str]] = []
    for record in shards:
        log_id = (record.get("log") or {}).get("id")
        if not log_id:
            log.warning("shard %s has no log ID for compiler SHA inference", record.get("id"))
            events.append({
                "time": "",
                "repo": "",
                "ref": "",
                "error": "shard log ID is missing",
            })
            continue
        try:
            text = client.get_bytes(
                f"{client.ado_base}/{build_id}/logs/{log_id}?{API}"
            ).decode("utf-8", "replace")
        except (OSError, ValueError) as exc:
            log.warning("cannot read shard log %s: %s", log_id, exc)
            events.append({
                "time": "",
                "repo": "",
                "ref": "",
                "error": f"cannot read shard log: {exc}",
            })
            continue
        match = re.search(r"^(\S+) Cloning (\S+?)(?:\.git)? at ref (\S+)", text, re.M)
        if match:
            events.append({"time": match.group(1), "repo": match.group(2), "ref": match.group(3)})
        else:
            log.warning("shard log %s has no 'Cloning ... at ref' line", log_id)
            events.append({
                "time": "",
                "repo": "",
                "ref": "",
                "error": "clone event is missing",
            })
    return events


def resolve_compiler(client: Client, events: list[dict[str, str]]) -> dict[str, Any]:
    if not events:
        log.warning("compiler SHA unknown: no shard recorded a clone time")
        return {"resolution": "unknown", "sha": None, "clone_events": []}
    for event in events:
        if event.get("error"):
            continue
        owner_repo = re.sub(r"^https://github\.com/", "", event["repo"])
        try:
            commits = client.gh_json_lines(
                f"repos/{owner_repo}/commits?sha={event['ref']}&until={event['time'][:19]}Z&per_page=1",
                "--jq",
                ".[] | {sha, date: .commit.committer.date}",
            )
        except ServiceError as exc:
            log.warning("cannot resolve compiler SHA for %s: %s", owner_repo, exc)
            commits = []
        event.update(commits[0] if commits else {"sha": None})
    shas = {event["sha"] for event in events if event.get("sha")}
    if any(not event.get("sha") for event in events):
        sha = None
        resolution = "incomplete-shards"
        log.warning("compiler SHA unresolved because one or more shards lack a resolved SHA")
    elif len(shas) == 1:
        sha, resolution = shas.pop(), "inferred-from-clone-time"
        log.info("compiler SHA %s (%s, %d shards agree)", sha[:12], resolution, len(events))
    else:
        sha = None
        resolution = "ambiguous-shards-differ" if shas else "unknown"
        log.warning("compiler SHA unresolved (%s): %s", resolution, sorted(shas))
    return {
        "repo": next((event["repo"] for event in events if event.get("repo")), None),
        "ref": next((event["ref"] for event in events if event.get("ref")), None),
        "sha": sha,
        "resolution": resolution,
        "clone_events": events,
    }


def acquire(
    issue_ref: str,
    run_dir: pathlib.Path,
    *,
    no_download: bool = False,
    all_artifacts: bool = False,
    client: Client | None = None,
) -> tuple[dict[str, Any], int]:
    started = time.monotonic()
    client = client or Client()
    owner, repo, number = parse_issue_ref(issue_ref)
    run_dir.mkdir(parents=True, exist_ok=True)
    artifact_dir = run_dir / "artifacts"
    artifact_dir.mkdir(exist_ok=True)
    log.info("fetch start: %s/%s#%d -> %s", owner, repo, number, run_dir.resolve())
    auth = subprocess.run(["gh", "auth", "status"], capture_output=True, text=True)
    if auth.returncode:
        log.warning("gh authentication check failed; GitHub reads may be unavailable or rate limited")
    else:
        log.info("gh authentication check succeeded")

    issue = client.gh_json_lines(
        f"repos/{owner}/{repo}/issues/{number}",
        "--jq",
        "{title, body, html_url, created_at, user: {login: .user.login}}",
    )[0]
    issue_author = (issue.get("user") or {}).get("login")
    if issue_author != TRUSTED_REPORT_BOT:
        raise ServiceError(
            f"tracking issue author must be exactly {TRUSTED_REPORT_BOT}, got {issue_author!r}"
        )
    build_match = re.search(r"buildId=(\d+)", issue.get("body") or "")
    if not build_match:
        raise ServiceError("tracking issue body has no buildId link")
    build_id = int(build_match.group(1))
    log.info("tracking issue %r -> ADO build %d", issue["title"], build_id)
    comments = client.gh_json_lines(
        "--paginate",
        f"repos/{owner}/{repo}/issues/{number}/comments",
        "--jq",
        ".[] | {id, html_url, body, user: {login: .user.login}}",
    )
    groups = trusted_error_groups(comments)
    parse_problems = []
    for group in groups:
        for problem in group.get("parse_problems", []):
            parse_problems.append(
                f"comment {group.get('comment_id')}: {problem}"
            )
    repo_entries = sum(len(group["repos"]) for group in groups)
    log.info("parsed %d error groups (%d repo entries) from %d comments", len(groups), repo_entries, len(comments))
    if not groups or not repo_entries:
        parse_problems.append(
            "tracking issue has no complete error-group comments; the report may still be posting"
        )

    try:
        info = client.get_json(f"{build_id}?{API}")
        available = {
            artifact["name"]: artifact
            for artifact in client.get_json(f"{build_id}/artifacts?{API}").get("value", [])
        }
    except urllib.error.HTTPError as exc:
        if exc.code != 404:
            raise
        info, available = {}, {}

    referenced = {
        repo_info[field].split("/")[0]
        for group in groups
        for repo_info in group["repos"]
        for field in ("raw_error", "replay")
        if repo_info.get(field)
    }
    wanted = sorted(referenced | ((set(available) - {"RepoList"}) if all_artifacts else set()))
    log.info(
        "build %d: %d artifacts published; %d wanted: %s",
        build_id,
        len(available),
        len(wanted),
        ", ".join(wanted),
    )

    status = "incomplete" if parse_problems else "ok"
    problems: list[str] = list(parse_problems)
    artifacts: list[dict[str, Any]] = []
    metadata: dict[str, Any] = {}
    if not available:
        status = "artifacts-expired"
        problems.append(f"build {build_id} has no published artifacts (retention expired or build missing)")
    else:
        for name in wanted:
            if name not in available:
                problems.append(f"artifact {name} referenced by comments is not published")
                continue
            zip_path = artifact_dir / f"{name}.zip"
            if zip_path.exists():
                transfer = {"bytes": zip_path.stat().st_size, "seconds": 0, "cached": True}
                log.info("reusing %s (%.1f MB already on disk)", name, transfer["bytes"] / 1e6)
            elif no_download:
                problems.append(
                    f"artifact {name} is not cached and was not downloaded (--no-download)"
                )
                continue
            else:
                transfer = client.download(name, available[name]["resource"]["downloadUrl"], zip_path)
            try:
                count = safe_extract(zip_path, run_dir, name)
            except (zipfile.BadZipFile, ValidationError) as exc:
                log.error("%s is unsafe or corrupt (%s); deleting it so the next run re-downloads", name, exc)
                zip_path.unlink(missing_ok=True)
                problems.append(f"artifact {name} is unsafe or corrupt: {exc}")
                continue
            except OSError as exc:
                log.error("%s extraction failed without replacing the prior root: %s", name, exc)
                problems.append(f"artifact {name} extraction failed: {exc}")
                continue
            log.info("extracted %s: %d files", name, count)
            meta_path = run_dir / name / "metadata.json"
            if meta_path.is_file():
                try:
                    with meta_path.open(encoding="utf-8") as f:
                        metadata[name] = json.load(f)
                except (OSError, json.JSONDecodeError) as exc:
                    problems.append(f"artifact {name} has unreadable metadata.json: {exc}")
            artifacts.append({
                "name": name,
                "zip": str(zip_path),
                "sha256": sha256_file(zip_path),
                "files": count,
                **transfer,
            })
        for group in groups:
            for repo_info in group["repos"]:
                for field in ("raw_error", "replay"):
                    relative = repo_info.get(field)
                    try:
                        present = bool(relative) and resolve_inside(run_dir, relative).is_file()
                    except ValidationError:
                        present = False
                    repo_info[f"{field}_present"] = present
                    if not present:
                        problems.append(f"{repo_info['repo']}: {field} {relative} missing")
        if problems:
            status = "incomplete"

    for problem in problems:
        log.warning("problem: %s", problem)
    compiler = (
        resolve_compiler(client, compiler_clone_events(client, build_id))
        if available
        else {"resolution": "unknown", "sha": None, "clone_events": []}
    )
    manifest = {
        "schema": 1,
        "status": status,
        "problems": problems,
        "tracking_issue": {
            "repo": f"{owner}/{repo}",
            "number": number,
            "title": issue.get("title"),
            "html_url": issue.get("html_url"),
            "created_at": issue.get("created_at"),
            "author": issue_author,
        },
        "run_stats": parse_run_stats(issue.get("body") or ""),
        "build": {
            "id": build_id,
            "url": f"https://typescript.visualstudio.com/TypeScript/_build/results?buildId={build_id}",
            "definition": (info.get("definition") or {}).get("name"),
            "start_time": info.get("startTime"),
            "finish_time": info.get("finishTime"),
            "harness_sha": info.get("sourceVersion"),
        },
        "compiler": compiler,
        "fetch_log": str(run_dir / "fetch.log"),
        "artifacts_available": sorted(available),
        "artifacts": artifacts,
        "metadata": metadata,
        "groups": groups,
    }
    atomic_write_json(run_dir / "manifest.json", manifest)
    log.info(
        "fetch done: status=%s, %d problems, %.1fs; manifest at %s",
        status,
        len(problems),
        time.monotonic() - started,
        run_dir / "manifest.json",
    )
    return manifest, 0 if status == "ok" else 3


def configure_logging(run_dir: pathlib.Path, verbose: bool) -> None:
    run_dir.mkdir(parents=True, exist_ok=True)
    root = logging.getLogger("serverlog")
    for handler in root.handlers:
        handler.close()
    root.handlers.clear()
    root.setLevel(logging.DEBUG)
    formatter = logging.Formatter(
        "%(asctime)s.%(msecs)03dZ %(levelname)-7s %(name)s: %(message)s",
        "%Y-%m-%dT%H:%M:%S",
    )
    formatter.converter = time.gmtime
    console = logging.StreamHandler(sys.stderr)
    console.setLevel(logging.DEBUG if verbose else logging.INFO)
    file_handler = logging.FileHandler(run_dir / "fetch.log", encoding="utf-8")
    file_handler.setLevel(logging.DEBUG)
    for handler in (console, file_handler):
        handler.setFormatter(formatter)
        root.addHandler(handler)


def fetch_main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("issue")
    parser.add_argument("--out", required=True, type=pathlib.Path)
    parser.add_argument("--no-download", action="store_true")
    parser.add_argument("--all-artifacts", action="store_true")
    parser.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)
    configure_logging(args.out, args.verbose)
    try:
        manifest, exit_code = acquire(
            args.issue,
            args.out,
            no_download=args.no_download,
            all_artifacts=args.all_artifacts,
        )
    except Exception:
        log.exception("fetch failed")
        return 1
    print(json.dumps({
        "status": manifest["status"],
        "build": manifest["build"]["id"],
        "groups": len(manifest["groups"]),
        "repo_entries": sum(len(group["repos"]) for group in manifest["groups"]),
        "compiler_sha": manifest["compiler"].get("sha"),
        "problems": len(manifest["problems"]),
    }))
    return exit_code
