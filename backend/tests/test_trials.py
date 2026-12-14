from uuid import uuid4

import pytest
from hypothesis import given
from hypothesis import strategies as st
from pydantic import ValidationError
from seed import login, seed_cards

from app.models import Card
from app.schemas import TrialInput


@given(st.integers(min_value=0, max_value=510), st.sampled_from(["ş", "😀"]))
def test_note_bounds_after_trimming(length, char):
    data = {
        "outcome": "negative",
        "request_id": uuid4(),
        "note": "  " + char * length + "\n",
    }
    if 1 <= length <= 500:
        assert TrialInput.model_validate(data).note == char * length
    else:
        with pytest.raises(ValidationError):
            TrialInput.model_validate(data)


def test_resubmit_once_and_repeat_as_new_trial(client, db):
    seed_cards(db)
    login(client, db)
    feed = client.get("/api/cards").json()["items"]
    card_id = feed[0]["id"]
    url = f"/api/cards/{card_id}/trials"
    data = {
        "request_id": str(uuid4()),
        "outcome": "negative",
        "note": "  Fazla ekşi.  ",
    }
    for invalid in (
        {"note": "  "},
        {"note": "a" * 501},
        {"outcome": "bad"},
        {"user_id": 1},
    ):
        assert client.post(url, json=data | invalid).status_code == 422
    first = client.post(url, json=data).json()
    assert first["note"] == "Fazla ekşi."
    assert not first["is_owner"]
    assert client.post(url, json=data).json() == first
    assert client.post(url, json=data | {"note": "Farklı"}).status_code == 409
    other = f"/api/cards/{feed[1]['id']}/trials"
    assert client.post(other, json=data).status_code == 409
    second = client.post(url, json=data | {"request_id": str(uuid4())}).json()
    assert second["id"] != first["id"]
    assert client.get(url).json()["items"][:2] == [second, first]
    assert first not in client.get(other).json()["items"]
    login(client, db, db.get_one(Card, card_id).author_id)
    assert client.post(url, json=data).json()["is_owner"]
    db.get_one(Card, card_id).status = "archived"
    db.commit()
    assert client.post(url, json=data).status_code == 404
    assert client.post(url, json=data | {"request_id": str(uuid4())}).status_code == 404


def test_concurrent_retries_share_a_single_trial(client, db):
    from concurrent.futures import ThreadPoolExecutor

    seed_cards(db)
    login(client, db)
    card_id = client.get("/api/cards").json()["items"][2]["id"]
    url = f"/api/cards/{card_id}/trials"
    data = {"request_id": str(uuid4()), "outcome": "mixed", "note": "Bir kez."}

    def send(_):
        response = client.post(url, json=data)
        assert response.status_code == 200
        return response.json()

    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(send, range(3)))
    assert rows[0] == rows[1] == rows[2]
    assert client.get(url).json()["items"] == [rows[0]]
