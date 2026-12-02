"""Run with PYTHONPATH pointing at the pinned sandbox checkout (Python 3)."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from backend.memory_os import SQLiteMemory, IdempotencyConflict, IdempotencyInProgress


def claim(db, key, fingerprint):
    return db.claim_idempotency(operation="chaos_execute", idempotency_key=key,
                                request_hash=fingerprint)


def check(path):
    db = SQLiteMemory(path)
    first = claim(db, "completed-key", "body-A")
    assert first == ("claimed", None)
    db.complete_idempotency(operation="chaos_execute", idempotency_key="completed-key",
                            response={"receipt": 17})
    replay = claim(SQLiteMemory(path), "completed-key", "body-A")
    assert replay == ("replay", {"receipt": 17})
    try:
        claim(db, "completed-key", "body-B")
    except IdempotencyConflict as exc:
        conflict = type(exc).__name__
    else:
        raise AssertionError("changed body accepted")
    writer = subprocess.run([sys.executable, __file__, "--writer", str(path)], check=False)
    assert writer.returncode == 73, writer.returncode
    try:
        claim(SQLiteMemory(path), "interrupted-key", "body-C")
    except IdempotencyInProgress as exc:
        pending = type(exc).__name__
    else:
        raise AssertionError("interrupted claim was granted twice")
    print(json.dumps(dict(first=first[0], after_completion=replay, changed_body=conflict,
                          interrupted_writer_exit=writer.returncode, after_exit=pending), indent=2))


if __name__ == "__main__":
    if sys.argv[1:2] == ["--writer"]:
        assert claim(SQLiteMemory(sys.argv[2]), "interrupted-key", "body-C") == ("claimed", None)
        os._exit(73)  # stop after durable reservation, before result persistence
    with tempfile.TemporaryDirectory() as directory:
        check(Path(directory) / "ledger.db")
