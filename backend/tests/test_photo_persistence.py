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


def picture(description):
    raw = io.BytesIO()
    exif = Image.Exif()
    exif[270] = description
    Image.new("RGB", (60, 40), "blue").save(raw, "JPEG", exif=exif)
    return raw.getvalue()


def verify_creation(client, base, compose):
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


def verify_trials(client, base, compose, card_id):
    detail = f"/api/cards/{card_id}"
    trials = detail + "/trials"
    upload = trials + "/with-photo"
    photo = picture("original")
    fields = {"outcome": "positive", "note": " Result ", "request_id": str(uuid4())}
    metadata = {"photo_equivalent": "false", "photo_alt": " Blue "}

    def send(url, values, data=photo, name="photo.jpg", actor=client):
        return actor.post(url + upload, data=values, files={"photo": (name, data)})

    def snapshot():
        return json.loads(
            compose(
                "exec",
                "-T",
                "api",
                "python",
                "-",
                source="""
import json
from pathlib import Path
from app.database import open_engine
with open_engine().connect() as conn:
    rows = conn.exec_driver_sql("SELECT id, photo_key FROM trials ORDER BY id").all()
    files = sorted(p.name for p in Path("/app/photos/v1").iterdir())
    print(json.dumps([[list(row) for row in rows], files]))
""",
            )
        )

    before, files = snapshot()
    form = fields | metadata
    first = send(base, form)
    assert first.status_code == 200
    saved = first.json()
    assert saved["photo"] == f"{trials}/{saved['id']}/photo"
    assert saved["is_owner"] and saved["note"] == "Result"
    assert saved["photo_alt"] == "Blue" and saved["photo_equivalent"] is False
    assert not {"photo_key", "photo_sha256", "request_id"} & saved.keys()
    original = client.get(base + saved["photo"])
    assert original.status_code == 200
    assert original.headers["content-type"] == "image/webp"
    assert original.headers["cache-control"] == "private, no-store"
    with Image.open(io.BytesIO(original.content)) as image:
        assert image.format == "WEBP" and not image.getexif()
    normalized = form | {"note": "Result", "photo_alt": "Blue"}
    assert send(base, normalized, name="new.jpg").json() == saved
    assert send(base, form, picture("changed")).status_code == 409
    assert send(base, form | {"photo_alt": "Red"}).status_code == 409
    assert send(base, form | {"photo_equivalent": "true"}).status_code == 409
    assert client.post(base + trials, json=fields).status_code == 409

    views = [saved]
    for _ in range(4):
        plain = fields | {"request_id": str(uuid4())}
        result = client.post(base + trials, json=plain)
        assert result.status_code == 200
        view = result.json()
        assert view["photo"] is view["photo_alt"] is view["photo_equivalent"] is None
        views.append(view)
    assert send(base, plain | metadata).status_code == 409
    assert client.post(base + trials, json=plain).json() == views[-1]

    # A second actor can use the same request ID and image on this card.
    token, _, _ = json.loads(compose("exec", "-T", "api", "python", "-", source=SEED))
    with httpx2.Client(headers={"origin": ORIGIN}, trust_env=False) as other:
        identity = other.post(
            base + "/api/invites/accept", json={"token": token}
        ).json()
        other.headers["x-csrf-token"] = identity["csrf"]
        assert other.get(base + saved["photo"]).content == original.content
        result = send(base, form, actor=other)
        assert result.status_code == 200
        assert not result.json()["is_owner"] and result.json()["id"] != saved["id"]
        views.append(result.json())

    page = client.get(base + detail).json()["trials"]
    assert page["items"] == views[:0:-1]
    assert page == client.get(base + trials).json()
    tail = client.get(base + trials, params={"cursor": page["next_cursor"]}).json()
    assert tail == {"items": [saved], "next_cursor": None}
    rows, stored = snapshot()
    assert len(rows) == len(before) + 6
    assert len(stored) == len(files) + 3  # Two trial files and SEED's second card.
    keys = [dict(rows)[view["id"]] for view in views if view["photo"]]
    assert len(set(keys)) == 2
    assert all(Path(key).name in stored for key in keys)

    def after_recreation(new_base):
        feed = client.get(new_base + "/api/cards")
        assert feed.status_code == 200
        client.headers["x-csrf-token"] = feed.headers["x-csrf-token"]
        response = client.get(new_base + saved["photo"])
        assert response.status_code == 200 and response.content == original.content
        replay = send(new_base, form)
        assert replay.status_code == 200 and replay.json() == saved
        assert snapshot() == [rows, stored]

    return after_recreation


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
            check_trials = verify_trials(client, endpoint(), compose, card_id)
            before = compose("ps", "-q", "api")
            compose("up", "-d", "--no-deps", "--force-recreate", "--wait", "api")
            assert before != compose("ps", "-q", "api")
            check_trials(endpoint())
            verify()
            assert client.get(endpoint() + pending).status_code == 200
    finally:
        compose("down", "--volumes", "--rmi", "local")
