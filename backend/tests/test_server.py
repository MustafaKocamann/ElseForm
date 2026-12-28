import json
import socket
import subprocess
import sys
import time
from http.client import HTTPConnection
from pathlib import Path


def test_an_idle_connection_outlives_the_web_proxy(monkeypatch):
    # Node drops an idle connection after 5 seconds. If the API closes it at the
    # same moment, the proxy can lose the next request and answer 500.
    dockerfile = Path(__file__).parents[1] / "Dockerfile"
    command = json.loads(dockerfile.read_text(encoding="utf-8").split("\nCMD ")[1])
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    command[command.index("--host") + 1] = "127.0.0.1"
    command[command.index("--port") + 1] = str(port)

    # The unknown address below never reaches the database.
    monkeypatch.setenv("POSTGRES_PASSWORD", "unused")

    def status() -> int:
        connection.request("GET", "/api/unknown")
        response = connection.getresponse()
        response.read()
        return response.status

    server = subprocess.Popen([sys.executable, "-m", *command])  # noqa: S603
    try:
        connection = HTTPConnection("127.0.0.1", port, timeout=10)
        deadline = time.monotonic() + 20
        while True:
            try:
                connection.connect()
                break
            except OSError:
                assert server.poll() is None and time.monotonic() < deadline
                time.sleep(0.1)
        # Without this, the client would silently open a second connection.
        connection.auto_open = 0
        assert status() == 404
        time.sleep(7)
        assert status() == 404
        connection.close()
    finally:
        server.terminate()
        server.wait(10)
