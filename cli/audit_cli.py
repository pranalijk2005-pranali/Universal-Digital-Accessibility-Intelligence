import argparse
import json
import os
import sys
import urllib.error
import urllib.request


def request_json(method: str, url: str, api_key: str | None = None, payload: dict | None = None) -> dict:
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["X-API-Key"] = api_key

    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        print(f"API error ({exc.code}): {body}", file=sys.stderr)
        sys.exit(1)
    except urllib.error.URLError as exc:
        print(f"Connection failed: {exc.reason}", file=sys.stderr)
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run accessibility scan via SaaS API for CI/CD")
    parser.add_argument("--url", required=True, help="Target page URL to audit")
    parser.add_argument("--min-score", type=int, default=80, help="Minimum passing score (default: 80)")
    parser.add_argument(
        "--api-url",
        default=os.getenv("A11Y_API_URL", "http://127.0.0.1:8000"),
        help="Backend base URL",
    )
    parser.add_argument(
        "--api-key",
        default=os.getenv("A11Y_API_KEY", ""),
        help="Optional API key sent as X-API-Key",
    )
    args = parser.parse_args()

    base_url = args.api_url.rstrip("/")
    created = request_json("POST", f"{base_url}/api/scans", api_key=args.api_key or None, payload={"url": args.url})
    scan_id = created.get("scan_id")
    if not scan_id:
        print("Missing scan_id in API response.", file=sys.stderr)
        sys.exit(1)

    report = request_json("GET", f"{base_url}/api/scans/{scan_id}", api_key=args.api_key or None)
    score = report.get("overall_score")
    issues = report.get("issues", [])

    print(f"Target URL : {report.get('target_url')}")
    print(f"Status     : {report.get('status')}")
    print(f"Score      : {score} / 100 (Min required: {args.min_score})")
    print(f"Issues     : {len(issues)}")

    for issue in issues:
        print(
            f" - [{issue.get('persona')}] {issue.get('wcag_ref')} ({issue.get('selector')}): "
            f"{issue.get('description')}"
        )

    if score is None or score < args.min_score:
        print(f"FAILED: Score {score} is below minimum threshold {args.min_score}.", file=sys.stderr)
        sys.exit(1)

    print("PASSED: Accessibility threshold met.")


if __name__ == "__main__":
    main()