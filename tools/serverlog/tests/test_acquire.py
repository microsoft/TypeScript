import io
import pathlib
import stat
import struct
import sys
import tempfile
import unittest
import urllib.error
import zipfile
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.acquire import (  # noqa: E402
    Client,
    ServiceError,
    acquire,
    compiler_clone_events,
    parse_group,
    parse_issue_ref,
    resolve_compiler,
    safe_extract,
    trusted_error_groups,
)


def central_header(name: bytes = b"a") -> bytes:
    return struct.pack(
        "<4s6H3L5H2L",
        b"PK\x01\x02",
        45,
        45,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        len(name),
        0,
        0,
        0,
        0,
        0,
        0,
    ) + name


def classic_eocd(entries: int, central_size: int, central_offset: int = 0) -> bytes:
    return struct.pack(
        "<4s4H2LH",
        b"PK\x05\x06",
        0,
        0,
        entries,
        entries,
        central_size,
        central_offset,
        0,
    )


class AcquireTests(unittest.TestCase):
    @staticmethod
    def report_comment(comment_id=123):
        return {
            "id": comment_id,
            "html_url": f"https://github.com/microsoft/TypeScript/issues/1#issuecomment-{comment_id}",
            "user": {"login": "typescript-automation[bot]"},
            "body": """<h2>panic handling request</h2>
Affected repos
<details><summary><a href="https://github.com/owner/example">example</a></summary>
Raw error text: <code>RepoResults1/owner.example.rawError.txt</code>
Replay commands: <code>RepoResults1/owner.example.replay.txt</code>
</details>""",
        }

    @staticmethod
    def fake_acquisition_client(comments):
        client = mock.Mock()
        def gh_json_lines(*args):
            joined = " ".join(args)
            if "issues/1/comments" in joined:
                return comments
            if "issues/1" in joined:
                return [{
                "title": "[ServerErrors] report",
                "body": "Build https://typescript.visualstudio.com/TypeScript/_build/results?buildId=123",
                "html_url": "https://github.com/microsoft/TypeScript/issues/1",
                "created_at": "2026-01-01T00:00:00Z",
                "user": {"login": "typescript-automation[bot]"},
                }]
            return []

        client.gh_json_lines.side_effect = gh_json_lines
        client.get_json.side_effect = lambda path: (
            {
                "value": [{
                    "name": "RepoResults1",
                    "resource": {"downloadUrl": "https://example.test/RepoResults1.zip"},
                }],
            }
            if "/artifacts?" in path
            else {"records": []}
            if "/timeline?" in path
            else {"sourceVersion": "a" * 40, "definition": {"name": "fixture"}}
        )
        return client

    def test_parse_issue_ref(self):
        self.assertEqual(parse_issue_ref("microsoft/TypeScript#65712"), ("microsoft", "TypeScript", 65712))
        self.assertEqual(
            parse_issue_ref("https://github.com/microsoft/TypeScript/issues/65712"),
            ("microsoft", "TypeScript", 65712),
        )
        with self.assertRaises(ServiceError):
            parse_issue_ref("not-an-issue")
        for invalid in (
            "prefix https://github.com/microsoft/TypeScript/issues/65712",
            "https://github.com/microsoft/TypeScript/issues/65712 trailing",
            "https://github.com/microsoft/TypeScript/issues/65712/extra",
            "https://github.com/microsoft/TypeScript/issues/65712?query=1",
            "prefix microsoft/TypeScript#65712",
            "microsoft/TypeScript#65712 trailing",
            "microsoft/TypeScript#65712junk",
        ):
            with self.assertRaises(ServiceError):
                parse_issue_ref(invalid)

    def test_parse_group_with_multiple_repositories(self):
        comment = {
            "id": 123,
            "html_url": "https://example.test/comment",
            "user": {"login": "typescript-automation[bot]"},
            "body": """<h2>panic handling request</h2>
```
stack
```
Affected repos
<details><summary><a href="https://github.com/owner/one">one</a></summary>
Raw error text: <code>RepoResults1/one.rawError.txt</code>
Replay commands: <code>RepoResults1/one.replay.txt</code>
<h4>Last few requests</h4>
```json
{"method":"textDocument/hover"}
```
<h4>Repro steps</h4>
```bash
git reset --hard 0123456789012345678901234567890123456789
```
</details>
<details><summary><a href="https://github.com/owner/two">two</a></summary>
Raw error text: <code>RepoResults2/two.rawError.txt</code>
Replay commands: <code>RepoResults2/two.replay.txt</code>
</details>""",
        }
        group = parse_group(comment)
        self.assertEqual(group["title"], "panic handling request")
        self.assertEqual(len(group["repos"]), 2)
        self.assertEqual(group["repos"][0]["last_requests"][0]["method"], "textDocument/hover")
        self.assertEqual(group["repos"][0]["repo_sha"], "0123456789012345678901234567890123456789")
        self.assertEqual(group["comment_author"], "typescript-automation[bot]")
        forged = dict(comment, user={"login": "attacker"})
        self.assertEqual(trusted_error_groups([forged, comment]), [group])

    def test_parse_group_reports_missing_repository_sections(self):
        comment = self.report_comment()
        comment["body"] += "\n<details><summary>unparseable repository</summary></details>"
        group = parse_group(comment)
        self.assertEqual(len(group["repos"]), 1)
        self.assertTrue(group["parse_problems"])

    def test_acquisition_does_not_hide_unparseable_group_beside_valid_group(self):
        valid = self.report_comment()
        malformed = self.report_comment(456)
        malformed["body"] = "<h2>Other failure</h2>\nAffected repos\nno repository sections"
        client = self.fake_acquisition_client([valid, malformed])
        with tempfile.TemporaryDirectory() as temp, mock.patch(
            "serverlog_service.acquire.subprocess.run",
            return_value=mock.Mock(returncode=0, stdout="", stderr=""),
        ):
            manifest, exit_code = acquire(
                "microsoft/TypeScript#1",
                pathlib.Path(temp),
                no_download=True,
                client=client,
            )
        self.assertEqual(exit_code, 3)
        self.assertEqual(manifest["status"], "incomplete")
        self.assertTrue(any("comment 456" in problem for problem in manifest["problems"]))

    def test_no_download_never_reports_success_without_a_cached_archive(self):
        client = self.fake_acquisition_client([self.report_comment()])
        with tempfile.TemporaryDirectory() as temp, mock.patch(
            "serverlog_service.acquire.subprocess.run",
            return_value=mock.Mock(returncode=0, stdout="", stderr=""),
        ):
            manifest, exit_code = acquire(
                "microsoft/TypeScript#1",
                pathlib.Path(temp),
                no_download=True,
                client=client,
            )
        self.assertEqual(exit_code, 3)
        self.assertNotEqual(manifest["status"], "ok")
        self.assertEqual(manifest["artifacts"], [])
        self.assertTrue(any("--no-download" in problem for problem in manifest["problems"]))

    def test_safe_extract_rejects_path_traversal(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "bad.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("../escape", "bad")
            with self.assertRaises(Exception):
                safe_extract(archive, root / "out", "RepoResults1")
            self.assertFalse((root / "escape").exists())

    def test_safe_extract_rejects_symlink(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "bad.zip"
            info = zipfile.ZipInfo("link")
            info.create_system = 3
            info.external_attr = (stat.S_IFLNK | 0o777) << 16
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr(info, "target")
            with self.assertRaises(zipfile.BadZipFile):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_safe_extract_writes_regular_files(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "ok.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "content")
            self.assertEqual(safe_extract(archive, root / "out", "RepoResults1"), 1)
            self.assertEqual((root / "out/RepoResults1/a.txt").read_text(), "content")
            self.assertEqual(safe_extract(archive, root / "out", "RepoResults1"), 1)

    def test_zip_preflight_rejects_huge_classic_metadata_before_zipfile(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "declared.zip"
            archive.write_bytes(struct.pack(
                "<4s4H2LH",
                b"PK\x05\x06",
                0,
                0,
                500,
                500,
                0,
                0,
                0,
            ))
            with (
                mock.patch("serverlog_service.acquire.MAX_ARCHIVE_ENTRIES", 100),
                mock.patch(
                    "serverlog_service.acquire.zipfile.ZipFile",
                    side_effect=AssertionError("ZipFile must not be constructed"),
                ),
                self.assertRaisesRegex(zipfile.BadZipFile, "too many entries"),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_rejects_zip64_huge_count_before_zipfile(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "zip64.zip"
            zip64 = struct.pack(
                "<4sQ2H2L4Q",
                b"PK\x06\x06",
                44,
                45,
                45,
                0,
                0,
                200_000,
                200_000,
                0,
                0,
            )
            locator = struct.pack("<4sLQL", b"PK\x06\x07", 0, 0, 1)
            eocd = struct.pack(
                "<4s4H2LH",
                b"PK\x05\x06",
                0,
                0,
                0xFFFF,
                0xFFFF,
                0xFFFFFFFF,
                0xFFFFFFFF,
                0,
            )
            archive.write_bytes(zip64 + locator + eocd)
            with (
                mock.patch(
                    "serverlog_service.acquire.zipfile.ZipFile",
                    side_effect=AssertionError("ZipFile must not be constructed"),
                ),
                self.assertRaisesRegex(zipfile.BadZipFile, "too many entries"),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_rejects_missing_zip64_locator_before_zipfile(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "missing-locator.zip"
            archive.write_bytes(
                b"padding-padding-padding"
                + struct.pack(
                    "<4s4H2LH",
                    b"PK\x05\x06",
                    0,
                    0,
                    0xFFFF,
                    0xFFFF,
                    0xFFFFFFFF,
                    0xFFFFFFFF,
                    0,
                )
            )
            with (
                mock.patch(
                    "serverlog_service.acquire.zipfile.ZipFile",
                    side_effect=AssertionError("ZipFile must not be constructed"),
                ),
                self.assertRaisesRegex(zipfile.BadZipFile, "locator is missing"),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_rejects_zip64_huge_central_directory_before_zipfile(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "zip64-central.zip"
            central_directory = b"x" * 65
            zip64 = struct.pack(
                "<4sQ2H2L4Q",
                b"PK\x06\x06",
                44,
                45,
                45,
                0,
                0,
                1,
                1,
                65,
                0,
            )
            locator = struct.pack(
                "<4sLQL",
                b"PK\x06\x07",
                0,
                len(central_directory),
                1,
            )
            eocd = struct.pack(
                "<4s4H2LH",
                b"PK\x05\x06",
                0,
                0,
                0xFFFF,
                0xFFFF,
                0xFFFFFFFF,
                0xFFFFFFFF,
                0,
            )
            archive.write_bytes(central_directory + zip64 + locator + eocd)
            with (
                mock.patch(
                    "serverlog_service.acquire.MAX_CENTRAL_DIRECTORY_BYTES",
                    64,
                ),
                mock.patch(
                    "serverlog_service.acquire.zipfile.ZipFile",
                    side_effect=AssertionError("ZipFile must not be constructed"),
                ),
                self.assertRaisesRegex(zipfile.BadZipFile, "directory is too large"),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_rejects_multidisk_and_invalid_ranges(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            for name, disk, central_size, central_offset, message in (
                ("multidisk.zip", 1, 0, 0, "multi-disk"),
                ("range.zip", 0, 10, 1000, "aligned"),
            ):
                archive = root / name
                archive.write_bytes(struct.pack(
                    "<4s4H2LH",
                    b"PK\x05\x06",
                    disk,
                    disk,
                    0,
                    0,
                    central_size,
                    central_offset,
                    0,
                ))
                with self.assertRaisesRegex(zipfile.BadZipFile, message):
                    safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_counts_actual_central_directory_headers(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "too-many-real-headers.zip"
            central = b"".join(central_header(str(index).encode()) for index in range(3))
            archive.write_bytes(central + classic_eocd(1, len(central)))
            with (
                mock.patch("serverlog_service.acquire.MAX_ARCHIVE_ENTRIES", 2),
                mock.patch(
                    "serverlog_service.acquire.zipfile.ZipFile",
                    side_effect=AssertionError("ZipFile must not be constructed"),
                ),
                self.assertRaisesRegex(zipfile.BadZipFile, "too many entries"),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_rejects_central_count_mismatch(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "count-mismatch.zip"
            central = central_header(b"a") + central_header(b"b")
            archive.write_bytes(central + classic_eocd(1, len(central)))
            with (
                mock.patch(
                    "serverlog_service.acquire.zipfile.ZipFile",
                    side_effect=AssertionError("ZipFile must not be constructed"),
                ),
                self.assertRaisesRegex(zipfile.BadZipFile, "entry count"),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_rejects_truncated_or_trailing_central_records(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            for name, central in (
                ("truncated.zip", central_header(b"name")[:-1]),
                ("trailing.zip", central_header(b"name") + b"x"),
            ):
                archive = root / name
                archive.write_bytes(central + classic_eocd(1, len(central)))
                with (
                    mock.patch(
                        "serverlog_service.acquire.zipfile.ZipFile",
                        side_effect=AssertionError("ZipFile must not be constructed"),
                    ),
                    self.assertRaisesRegex(
                        zipfile.BadZipFile,
                        "central directory record|central directory header",
                    ),
                ):
                    safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_accepts_central_directory_boundary(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "boundary.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "content")
            data = archive.read_bytes()
            eocd = data.rfind(b"PK\x05\x06")
            central_size = struct.unpack_from("<L", data, eocd + 12)[0]
            with mock.patch(
                "serverlog_service.acquire.MAX_CENTRAL_DIRECTORY_BYTES",
                central_size,
            ):
                self.assertEqual(
                    safe_extract(archive, root / "out", "RepoResults1"),
                    1,
                )

    def test_zip_preflight_accepts_zip64_with_nonsentinel_classic_fields(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "nonsentinel.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "content")
            data = archive.read_bytes()
            eocd_offset = data.rfind(b"PK\x05\x06")
            eocd = data[eocd_offset:]
            (
                _signature,
                disk_number,
                central_disk,
                disk_entries,
                total_entries,
                central_size,
                central_offset,
                comment_length,
            ) = struct.unpack("<4s4H2LH", eocd[:22])
            self.assertEqual(comment_length, 0)
            zip64 = struct.pack(
                "<4sQ2H2L4Q",
                b"PK\x06\x06",
                44,
                45,
                45,
                disk_number,
                central_disk,
                disk_entries,
                total_entries,
                central_size,
                central_offset,
            )
            locator = struct.pack(
                "<4sLQL",
                b"PK\x06\x07",
                0,
                eocd_offset,
                1,
            )
            archive.write_bytes(data[:eocd_offset] + zip64 + locator + eocd)
            self.assertEqual(
                safe_extract(archive, root / "out", "RepoResults1"),
                1,
            )

    def test_zip_preflight_rejects_eocd_signature_embedded_in_comment(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "comment-signature.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "content")
                z.comment = b"prefix-PK\x05\x06-suffix"
            with (
                mock.patch(
                    "serverlog_service.acquire.zipfile.ZipFile",
                    side_effect=AssertionError("ZipFile must not be constructed"),
                ),
                self.assertRaisesRegex(
                    zipfile.BadZipFile,
                    "comment length|valid terminal EOCD",
                ),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_zip_preflight_accepts_force_zip64_and_small_limit_zip64(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            force_archive = root / "force.zip"
            with zipfile.ZipFile(force_archive, "w") as z:
                with z.open("RepoResults1/force.txt", "w", force_zip64=True) as member:
                    member.write(b"content")
            self.assertEqual(
                safe_extract(force_archive, root / "force-out", "RepoResults1"),
                1,
            )

            large_archive = root / "large-entry.zip"
            with mock.patch.object(zipfile, "ZIP64_LIMIT", 4):
                with zipfile.ZipFile(large_archive, "w", allowZip64=True) as z:
                    z.writestr("RepoResults1/large.txt", "content")
            self.assertEqual(
                safe_extract(large_archive, root / "large-out", "RepoResults1"),
                1,
            )

    def test_safe_extract_replaces_partial_existing_root(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "ok.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "a")
                z.writestr("RepoResults1/b.txt", "b")
            partial = root / "out/RepoResults1"
            partial.mkdir(parents=True)
            (partial / "a.txt").write_text("a")
            safe_extract(archive, root / "out", "RepoResults1")
            self.assertEqual((partial / "b.txt").read_text(), "b")

    def test_safe_extract_replaces_existing_root_with_extra_entries(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "ok.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/nested/a.txt", "a")
            extracted = root / "out/RepoResults1"
            safe_extract(archive, root / "out", "RepoResults1")
            (extracted / "extra.txt").write_text("injected")
            (extracted / "extra-dir").mkdir()
            (extracted / "extra-dir/child.txt").write_text("injected")
            safe_extract(archive, root / "out", "RepoResults1")
            self.assertEqual((extracted / "nested/a.txt").read_text(), "a")
            self.assertFalse((extracted / "extra.txt").exists())
            self.assertFalse((extracted / "extra-dir").exists())

    def test_safe_extract_rejects_file_child_collision_before_writing(self):
        for names in (
            ("RepoResults1/a", "RepoResults1/a/nested/child"),
            ("RepoResults1/a/nested/child", "RepoResults1/a"),
        ):
            with self.subTest(names=names), tempfile.TemporaryDirectory() as temp:
                root = pathlib.Path(temp)
                archive = root / "collision.zip"
                with zipfile.ZipFile(archive, "w") as z:
                    for name in names:
                        z.writestr(name, "content")
                with self.assertRaisesRegex(zipfile.BadZipFile, "collision"):
                    safe_extract(archive, root / "out", "RepoResults1")
                self.assertFalse((root / "out/RepoResults1").exists())

    def test_sibling_archive_validation_checks_ancestors_linearly(self):
        from serverlog_service.acquire import _validated_archive_members

        original_path = pathlib.PurePosixPath
        accesses = 0

        class CountingPath(original_path):
            @property
            def parents(self):
                nonlocal accesses
                accesses += 1
                return super().parents

        members = [zipfile.ZipInfo(f"RepoResults1/{i}.txt") for i in range(500)]
        archive = mock.Mock()
        archive.infolist.return_value = members
        with mock.patch("serverlog_service.acquire.pathlib.PurePosixPath", CountingPath):
            self.assertEqual(_validated_archive_members(archive, "RepoResults1"), members)
        self.assertLessEqual(accesses, 2 * len(members))

    def test_safe_extract_failure_cleans_staging_and_preserves_prior_root(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "new.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/new.txt", "new")
            prior = root / "out/RepoResults1"
            prior.mkdir(parents=True)
            (prior / "old.txt").write_text("old")
            original = zipfile.ZipFile.open
            opens = 0

            def fail_open(self, member, *args, **kwargs):
                nonlocal opens
                opens += 1
                if getattr(member, "filename", member) == "RepoResults1/new.txt":
                    raise OSError("injected extraction failure")
                return original(self, member, *args, **kwargs)

            with (
                mock.patch.object(zipfile.ZipFile, "open", fail_open),
                self.assertRaisesRegex(OSError, "injected"),
            ):
                safe_extract(archive, root / "out", "RepoResults1")
            self.assertEqual((prior / "old.txt").read_text(), "old")
            self.assertFalse((prior / "new.txt").exists())
            self.assertEqual(list((root / "out").glob(".RepoResults1.staging.*")), [])

    def test_safe_extract_rejects_members_outside_expected_root_before_writing(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "mixed.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "content")
                z.writestr("state.json", "overwrite")
            with self.assertRaises(zipfile.BadZipFile):
                safe_extract(archive, root / "out", "RepoResults1")
            self.assertFalse((root / "out/RepoResults1/a.txt").exists())
            self.assertFalse((root / "out/state.json").exists())

    def test_safe_extract_enforces_expansion_limit(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "large.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/large.txt", "12345")
            with (
                mock.patch("serverlog_service.acquire.MAX_EXTRACTED_BYTES", 4),
                self.assertRaises(zipfile.BadZipFile),
            ):
                safe_extract(archive, root / "out", "RepoResults1")

    def test_http_reads_reject_advertised_and_streamed_overflow(self):
        class Response(io.BytesIO):
            def __init__(self, data, length=None):
                super().__init__(data)
                self.headers = {}
                if length is not None:
                    self.headers["Content-Length"] = str(length)

            def __enter__(self):
                return self

            def __exit__(self, *args):
                self.close()

        client = Client(retries=1)
        with (
            mock.patch(
                "urllib.request.urlopen",
                return_value=Response(b"small", length=100),
            ),
            self.assertRaisesRegex(ServiceError, "advertises"),
        ):
            client.get_bytes("https://example.test", max_bytes=10)
        with (
            mock.patch(
                "urllib.request.urlopen",
                return_value=Response(b"x" * 11),
            ),
            self.assertRaisesRegex(ServiceError, "streamed limit"),
        ):
            client.get_bytes("https://example.test", max_bytes=10)

    def test_download_stream_limit_removes_partial_file(self):
        class Response(io.BytesIO):
            headers = {}

            def __enter__(self):
                return self

            def __exit__(self, *args):
                self.close()

        with tempfile.TemporaryDirectory() as temp:
            destination = pathlib.Path(temp) / "artifact.zip"
            client = Client(retries=1)
            with (
                mock.patch(
                    "serverlog_service.acquire.MAX_DOWNLOAD_BYTES",
                    4,
                ),
                mock.patch(
                    "urllib.request.urlopen",
                    return_value=Response(b"12345"),
                ),
                self.assertRaisesRegex(ServiceError, "streamed limit"),
            ):
                client.download(
                    "fixture",
                    "https://typescript.visualstudio.com/artifact",
                    destination,
                )
            self.assertFalse(destination.exists())
            self.assertFalse(destination.with_suffix(".zip.part").exists())

    def test_safe_extract_checks_crc_while_streaming(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "crc.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "content")
            data = bytearray(archive.read_bytes())
            with zipfile.ZipFile(archive) as z:
                info = z.getinfo("RepoResults1/a.txt")
            name_length, extra_length = struct.unpack_from(
                "<HH",
                data,
                info.header_offset + 26,
            )
            data_offset = info.header_offset + 30 + name_length + extra_length
            data[data_offset] ^= 0xFF
            archive.write_bytes(data)
            with self.assertRaises(zipfile.BadZipFile):
                safe_extract(archive, root / "out", "RepoResults1")
            self.assertFalse((root / "out/RepoResults1").exists())

    def test_safe_extract_revalidates_cached_archive_payload(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            archive = root / "cached.zip"
            with zipfile.ZipFile(archive, "w") as z:
                z.writestr("RepoResults1/a.txt", "content")
            destination = root / "out"
            safe_extract(archive, destination, "RepoResults1")
            with zipfile.ZipFile(archive) as z:
                info = z.getinfo("RepoResults1/a.txt")
            data = bytearray(archive.read_bytes())
            name_length, extra_length = struct.unpack_from(
                "<HH",
                data,
                info.header_offset + 26,
            )
            data[info.header_offset + 30 + name_length + extra_length] ^= 0xFF
            archive.write_bytes(data)
            with self.assertRaises(zipfile.BadZipFile):
                safe_extract(archive, destination, "RepoResults1")

    def test_retry_policy_retries_server_errors(self):
        attempts = []
        sleeps = []

        def operation():
            attempts.append(len(attempts) + 1)
            if len(attempts) < 3:
                raise urllib.error.HTTPError("https://example.test", 503, "busy", {}, None)
            return "ok"

        client = Client(retries=3, sleep=sleeps.append)
        self.assertEqual(client._with_retries("fixture", operation), "ok")
        self.assertEqual(attempts, [1, 2, 3])
        self.assertEqual(sleeps, [2, 4])

    def test_retry_policy_does_not_retry_not_found(self):
        attempts = []

        def operation():
            attempts.append(1)
            raise urllib.error.HTTPError("https://example.test", 404, "missing", {}, None)

        client = Client(retries=3, sleep=lambda _: None)
        with self.assertRaises(urllib.error.HTTPError):
            client._with_retries("fixture", operation)
        self.assertEqual(len(attempts), 1)

    def test_compiler_inference_tolerates_missing_timeline(self):
        client = mock.Mock()
        client.get_json.side_effect = urllib.error.HTTPError(
            "https://example.test", 404, "missing", {}, None
        )
        self.assertEqual(compiler_clone_events(client, 1), [])

    def test_compiler_inference_requires_every_shard_to_resolve(self):
        client = mock.Mock()
        client.gh_json_lines.side_effect = [
            [{"sha": "a" * 40, "date": "2026-01-01T00:00:00Z"}],
            ServiceError("lookup failed"),
        ]
        events = [
            {"repo": "microsoft/TypeScript", "ref": "main", "time": "2026-01-01T00:00:00"},
            {"repo": "microsoft/TypeScript", "ref": "main", "time": "2026-01-01T00:00:00"},
        ]
        result = resolve_compiler(client, events)
        self.assertIsNone(result["sha"])
        self.assertEqual(result["resolution"], "incomplete-shards")


if __name__ == "__main__":
    unittest.main()
