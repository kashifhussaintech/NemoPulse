import base64
import json
import os
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)
here = Path(__file__).parent
f = json.loads((here / "fixture.json").read_text())
base = {"ledger": f["ledger"], "today": f["today"]}


class TestAPI(unittest.TestCase):
    def test_forecasts(self):
        for c in f["cases"]:
            res = client.post(
                "/simulate",
                json=dict(
                    **base,
                    cost=350000,
                    delay=c["delay"],
                    shock=200000,
                    reserve=c["reserve"],
                    horizon=c["horizon"],
                ),
            )
            self.assertEqual(res.json(), c["expected"])

    def test_leaks(self):
        self.assertEqual(client.post("/leaks", json=base).json(), f["signals"])

    def test_voice(self):
        for row in f["notes"]:
            self.assertEqual(
                client.post(
                    "/parse/voice", json={"text": row["text"], "today": f["today"]}
                ).json(),
                row["rows"],
            )

    def test_chat(self):
        self.assertEqual(
            client.post(
                "/chat", json=dict(**base, question="Can I buy headphones for 3500?")
            ).json()["amount"],
            -140000,
        )

    def test_pdf(self):
        sample = (here / "../../demo/Statement.pdf").read_bytes()
        rows = client.post("/parse/pdf", files={"file": ("demo.pdf", sample)}).json()
        self.assertEqual([r["amount"] for r in rows], [5000, 3000, 3000, 8000])
        self.assertEqual(rows[1], rows[2])
        self.assertEqual(rows[3]["kind"], "income")
        self.assertEqual(
            client.post("/parse/pdf", files={"file": ("empty.pdf", b"")}).status_code,
            422,
        )

    def test_backup(self):
        with tempfile.TemporaryDirectory() as tmp:
            from unittest.mock import patch

            with patch.dict(
                os.environ, {"DATABASE_URL": "", "NEMO_DB": tmp + "/test.sqlite"}
            ):
                d = {"id": "b" * 64}
                payload = base64.b64encode(os.urandom(128)).decode()
                self.assertEqual(client.post("/sync", json=d).status_code, 404)
                for code in (200, 409):
                    self.assertEqual(
                        client.post(
                            "/sync", json=dict(**d, payload=payload)
                        ).status_code,
                        code,
                    )
                self.assertEqual(
                    client.post("/sync", json=d).json()["payload"], payload
                )
                self.assertEqual(
                    client.post("/sync", json={"id": "invalid"}).status_code, 422
                )
