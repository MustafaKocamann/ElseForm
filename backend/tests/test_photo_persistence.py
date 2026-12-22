import io
import json
import os
import secrets
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import httpx2
from PIL import Image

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


def verify_creation(client, base, compose):
    def picture(description):
        raw = io.BytesIO()
        exif = Image.Exif()
        exif[270] = description
        Image.new("RGB", (60, 40), "blue").save(raw, "JPEG", exif=exif)
        return raw.getvalue()

    data = picture("one")
    fields = {
        "category": "life_hacks",
        "request_id": str(uuid4()),
        "title": " " + "t" * 80 + " ",
        "steps": "s" * 800,
        "materials": "m" * 300,
        "difference": "d" * 240,
        "minutes": "2147483647",
        "photo_equivalent": "false",
        "photo_alt": "a" * 350,
    }

    def submit(values, photo=data, name="one.jpg"):
        return client.post(
            base + "/api/cards",
            data=values,
            files={"photo": (name, photo, "image/png")},
        )

    def totals():
        return json.loads(
            compose(
                "exec",
                "-T",
                "api",
                "python",
                "-",
                source="""
from app.database import open_engine
from pathlib import Path
import json
with open_engine().connect() as conn:
    print(json.dumps([conn.exec_driver_sql("SELECT count(*) FROM cards WHERE photo_sha256 IS NOT NULL").scalar(),len(list(Path("/app/photos/v1").glob("*.webp")))]))
""",
            )
        )

    before = totals()
    result = submit(fields)
    assert result.status_code == 201
    card = result.json()
    assert set(card) == set(
        client.get(base + "/openapi.json").json()["components"]["schemas"][
            "AuthorCard"
        ]["properties"]
    )
    assert card["status"] == "pending" and card["published_at"] is None
    assert card["title"] == "t" * 80 and card["minutes"] == 2147483647
    pending, published = client.get(base + "/api/me/cards").json()["items"]
    assert pending == card and published["status"] == "published"
    assert published["photo_alt"] is published["photo_equivalent"] is None
    assert submit(fields, name="two.bin").json() == card
    assert submit(fields, picture("two")).status_code == 409
    for conflict in (False, True):
        params = fields | {"request_id": str(uuid4())}
        with ThreadPoolExecutor(2) as pool:
            responses = list(
                pool.map(
                    submit,
                    [params, params | {"title": "other"} if conflict else params],
                )
            )
        assert sorted(r.status_code for r in responses) == (
            [201, 409] if conflict else [200, 201]
        )
        winner = next(r.json() for r in responses if r.status_code == 201)
        assert (
            client.get(base + winner["photo"]).headers["content-type"] == "image/webp"
        )
    blank = fields | {
        "request_id": str(uuid4()),
        "category": "food",
        "photo_equivalent": "true",
        "photo_alt": " ",
        "minutes": " ",
        "materials": " ",
    }
    padded = submit(blank, data.ljust(5000000, b" "))
    assert padded.status_code == 201
    assert all(
        padded.json()[key] is None for key in ("photo_alt", "minutes", "materials")
    )
    assert totals() == [n + 4 for n in before]
    token, _, _ = json.loads(compose("exec", "-T", "api", "python", "-", source=SEED))
    with httpx2.Client(headers={"origin": ORIGIN}, trust_env=False) as other:
        identity = other.post(
            base + "/api/invites/accept", json={"token": token}
        ).json()
        other.headers["x-csrf-token"] = identity["csrf"]
        assert other.get(base + card["photo"]).status_code == 404
        result = other.post(
            base + "/api/cards", data=fields, files={"photo": ("same", data)}
        )
        assert result.status_code == 201 and result.json()["id"] != card["id"]
    return card["photo"]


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
            client.headers["x-csrf-token"] = client.get(
                endpoint() + "/api/cards"
            ).headers["x-csrf-token"]
            pending = verify_creation(client, endpoint(), compose)
            before = compose("ps", "-q", "api")
            compose("up", "-d", "--no-deps", "--force-recreate", "--wait", "api")
            assert before != compose("ps", "-q", "api")
            verify()
            assert client.get(endpoint() + pending).status_code == 200
    finally:
        compose("down", "--volumes", "--rmi", "local")
