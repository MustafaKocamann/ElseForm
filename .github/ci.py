import json
import os
import sys

JOBS = ("backend", "frontend", "integration")


def jobs_for(paths):
    jobs = set()
    for path in paths:
        if path.startswith(
            ("backend/app/", "backend/tests/fixtures/", ".github/")
        ) or path in {
            "compose.e2e.yaml",
            "backend/tests/seed.py",
            "compose.yaml",
            ".env.example",
            ".gitattributes",
        }:
            return set(JOBS)
        if path.startswith(("backend/", "frontend/")):
            jobs.add(path.split("/")[0])
            if not path.startswith(("backend/tests/", "frontend/tests/")):
                jobs.add("integration")
    return jobs


def verify(needs):
    required = ["changes", "gitleaks"]
    outputs = needs.get("changes", {}).get("outputs", {})
    for job in JOBS:
        if outputs.get(job) == "true":
            required.append(job)
        elif outputs.get(job) != "false":
            raise SystemExit(f"Missing or invalid selection for {job}")
    for job in required:
        if needs.get(job, {}).get("result") != "success":
            raise SystemExit(f"Required job did not succeed: {job}")


if __name__ == "__main__":
    if sys.argv[1:] == ["verify"]:
        verify(json.loads(os.environ["NEEDS"]))
    else:
        paths = sys.stdin.buffer.read().decode(errors="replace").split("\0")
        selected = jobs_for(paths)
        for name in JOBS:
            print(f"{name}={str(name in selected).lower()}")
