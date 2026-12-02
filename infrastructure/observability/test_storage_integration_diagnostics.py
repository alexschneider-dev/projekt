"""Prüft Prozessfehler ohne Docker oder Produktionsdienste."""
import contextlib
import importlib.util
import io
from pathlib import Path
import subprocess
import sys
import sqlite3
import tarfile
import tempfile
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location(
    'storage_integration',
    Path(__file__).with_name('test-storage-integration.py'),
)
integration = importlib.util.module_from_spec(spec)
spec.loader.exec_module(integration)


class CommandTests(unittest.TestCase):
    def test_failure_retains_and_reports_stderr(self):
        with self.assertRaises(subprocess.CalledProcessError) as caught:
            integration.command(
                sys.executable,
                '-c',
                'import sys; print("Snapshot fehlgeschlagen", file=sys.stderr); sys.exit(7)',
            )
        self.assertEqual(caught.exception.returncode, 7)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            integration.report_failure(caught.exception)
        self.assertIn('Snapshot fehlgeschlagen', output.getvalue())

    def test_hung_command_is_bounded_and_partial_output_is_reported(self):
        with self.assertRaises(subprocess.TimeoutExpired) as caught:
            integration.command(
                sys.executable,
                '-u',
                '-c',
                'import time; print("Snapshot gestartet"); time.sleep(30)',
                timeout=0.5,
            )
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            integration.report_failure(caught.exception)
        self.assertIn('Snapshot gestartet', output.getvalue())
        self.assertIn('timed out', output.getvalue())

    def test_success_keeps_json_separate_from_stderr(self):
        code = 'import sys; print("{}"); print("Warnung", file=sys.stderr)'
        self.assertEqual(integration.command(sys.executable, '-c', code), '{}')
        self.assertIn('Warnung', integration.command(sys.executable, '-c', code, include_stderr=True))


class ArchiveTests(unittest.TestCase):
    def test_roundtrip_preserves_dashboard_and_plugins_without_read_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with sqlite3.connect(root / 'grafana.db') as database:
                database.execute('CREATE TABLE dashboard (title TEXT)')
                database.execute("INSERT INTO dashboard VALUES ('Wiederherstellungstest')")
            plugin = root / 'plugin.txt'
            plugin.write_text('Testplugin')
            source = root / 'source.tar.gz'
            downloaded = root / 'download.tar.gz'
            with tarfile.open(source, 'w:gz') as archive:
                archive.add(root / 'grafana.db', arcname='grafana.db')
                archive.add(plugin, arcname='plugins/test/plugin.txt')
            downloaded.write_bytes(source.read_bytes())
            destination = root / 'restore'

            with patch.object(Path, 'read_bytes', side_effect=AssertionError):
                integration.verify_and_extract_backup(source, downloaded, destination)

            self.assertEqual((destination / 'plugins/test/plugin.txt').read_text(), 'Testplugin')
            with sqlite3.connect(destination / 'grafana.db') as database:
                self.assertEqual(
                    database.execute('SELECT title FROM dashboard').fetchone(),
                    ('Wiederherstellungstest',),
                )

    def test_corrupt_download_is_rejected_before_extraction(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / 'source'
            downloaded = root / 'download'
            source.write_bytes(b'original')
            downloaded.write_bytes(b'corrupted')

            with self.assertRaisesRegex(AssertionError, 'Prüfsumme'):
                integration.verify_and_extract_backup(source, downloaded, root / 'restore')

            self.assertFalse((root / 'restore').exists())


    def test_insufficient_space_fails_before_writing_archive_contents(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            archive_path = root / 'backup.tar.gz'
            with tarfile.open(archive_path, 'w:gz') as archive:
                entry = tarfile.TarInfo('grafana.db')
                entry.size = 4
                archive.addfile(entry, io.BytesIO(b'test'))

            with patch.object(integration.shutil, 'disk_usage') as usage:
                usage.return_value.free = 1024
                with self.assertRaisesRegex(RuntimeError, 'Zu wenig Speicherplatz'):
                    integration.verify_and_extract_backup(archive_path, archive_path, root / 'restore')

            self.assertFalse((root / 'restore/grafana.db').exists())


if __name__ == '__main__':
    unittest.main()
