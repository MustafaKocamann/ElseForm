import json
import os
import secrets
import shutil
import subprocess
from pathlib import Path

import httpx2

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "http://127.0.0.1:3105"

SEED = """
import io,json,secrets
from datetime import UTC,datetime,timedelta
from uuid import uuid4
from PIL import Image
from sqlalchemy.orm import Session
from app.auth import digest
from app.database import open_engine
from app.models import Card,Invite,User
from app.services.images import prepare,store
from contextlib import closing
raw=io.BytesIO()
Image.new("RGB",(200,130),"red").save(raw,"PNG")
raw.seek(0)
token=secrets.token_urlsafe()
now=datetime.now(UTC)
with Session(open_engine()) as db:
    author=User(name="Tester")
    db.add(author)
    db.flush()
    db.add(Invite(user_id=author.id,digest=digest(token),expires_at=now+timedelta(minutes=10)))
    prepared=prepare(raw)
    with closing(store(db,prepared)) as created:
        card=Card(author_id=author.id,request_id=uuid4(),category="food",title="Sample",difference="a",steps="b",status="published",published_at=now,photo_key=created.key_for(db))
        db.add(card)
        db.commit()
        print(json.dumps([token,card.id,prepared.data.hex()]))
"""


def test_private_volume_survives_recreation(tmp_path):
    docker = shutil.which("docker")
    assert docker
    project = "elseform-photo-" + secrets.token_hex(8)
    override = tmp_path / "isolate.yaml"
    override.write_text(
        """services:
  db:
    volumes: !override
      - type: tmpfs
        target: /var/lib/postgresql/data
  api:
    ports: !override ["127.0.0.1::8000"]
""",
        encoding="utf8",
    )
    env = dict(os.environ, POSTGRES_PASSWORD=secrets.token_urlsafe(), WEB_ORIGIN=ORIGIN)

    def compose(*args, source=None):
        return subprocess.run(  # noqa: S603
            [
                docker,
                "compose",
                "-p",
                project,
                "-f",
                "compose.yaml",
                "-f",
                str(override),
                *args,
            ],
            cwd=ROOT,
            env=env,
            check=True,
            input=source,
            stdout=subprocess.PIPE,
            text=True,
            encoding="utf8",
            timeout=300,
        ).stdout.strip()

    def endpoint():
        port = compose("port", "api", "8000")
        assert port.startswith("127.0.0.1:")
        return "http://" + port

    try:
        compose("up", "--build", "-d", "--wait", "db", "api")
        compose("exec", "-T", "api", "alembic", "upgrade", "head")
        script = Path(__file__).with_name("photo_cases.py").read_text(encoding="utf8")
        print(
            compose(
                "exec",
                "-T",
                "-e",
                "ELSEFORM_PHOTO_TEST=1",
                "api",
                "python",
                "-",
                source=script,
            )
        )
        token, card_id, expected = json.loads(
            compose("exec", "-T", "api", "python", "-", source=SEED)
        )
        with httpx2.Client(headers={"Origin": ORIGIN}, trust_env=False) as client:
            base = endpoint()
            client.post(
                base + "/api/invites/accept", json={"token": token}
            ).raise_for_status()
            path = f"/api/cards/{card_id}/photo"

            def verify():
                response = client.get(endpoint() + path)
                assert response.status_code == 200
                assert response.content == bytes.fromhex(expected)
                assert response.headers["content-type"] == "image/webp"
                assert response.headers["cache-control"] == "private, no-store"

            verify()
            assert (
                compose(
                    "exec",
                    "-T",
                    "api",
                    "python",
                    "-m",
                    "app.services.images",
                    "cleanup",
                )
                == "removed=0 failed=0"
            )
            before = compose("ps", "-q", "api")
            compose("up", "-d", "--no-deps", "--force-recreate", "--wait", "api")
            assert before != compose("ps", "-q", "api")
            verify()
    finally:
        compose("down", "--volumes", "--rmi", "local")
