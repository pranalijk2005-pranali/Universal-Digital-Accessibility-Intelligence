from urllib.parse import urlparse
from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeoutError


def is_safe_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return False
    blocked_hosts = {"localhost", "127.0.0.1", "0.0.0.0", "169.254.169.254"}
    return (parsed.hostname or "").lower() not in blocked_hosts


async def run_persona_audit(target_url: str) -> tuple[int, dict, list[dict]]:
    if not is_safe_url(target_url):
        raise ValueError("Invalid or disallowed URL")

    issues: list[dict] = []

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--disable-http2"],
        )
        context = await browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            ),
            viewport={"width": 1280, "height": 800},
        )
        page = await context.new_page()
        page.set_default_timeout(15000)

        try:
            await page.goto(target_url, wait_until="domcontentloaded", timeout=45000)
        except PlaywrightTimeoutError:
            await browser.close()
            raise RuntimeError(f"Timed out while loading {target_url} after 45 seconds.")

        # 1. Screen Reader & Language Check
        html_lang = await page.evaluate("() => document.documentElement.lang || ''")
        if not html_lang.strip():
            issues.append({
                "persona": "screen_reader",
                "wcag_ref": "3.1.1 Language of Page",
                "priority_score": 85,
                "selector": "html",
                "description": "Missing lang attribute on <html>; screen readers cannot detect the language.",
                "suggested_fix": '<html lang="en">',
            })

        missing_alt = await page.evaluate(
            """() => Array.from(document.querySelectorAll('img')).filter(img => {
                const alt = img.getAttribute('alt');
                return alt === null || alt.trim() === '';
            }).length"""
        )
        if missing_alt > 0:
            issues.append({
                "persona": "screen_reader",
                "wcag_ref": "1.1.1 Non-text Content",
                "priority_score": 90,
                "selector": "img",
                "description": f"Found {missing_alt} image(s) missing descriptive alt text.",
                "suggested_fix": '<img src="..." alt="Describe the image content clearly" />',
            })

        # 2. Keyboard-Only Navigation Check
        focusable_count = await page.evaluate(
            """() => document.querySelectorAll(
                'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
            ).length"""
        )
        tab_stops = 0
        for _ in range(min(focusable_count, 15)):
            await page.keyboard.press("Tab")
            tag = await page.evaluate("() => document.activeElement ? document.activeElement.tagName : ''")
            if tag and tag != "BODY":
                tab_stops += 1

        if focusable_count > 0 and tab_stops == 0:
            issues.append({
                "persona": "keyboard_only",
                "wcag_ref": "2.1.1 Keyboard",
                "priority_score": 95,
                "selector": "body",
                "description": "Interactive elements could not be reached using the Tab key.",
                "suggested_fix": "Use native <button> or <a href> tags instead of clickable <div> elements.",
            })

        # 3. Low Vision / Reflow Check
        overflow = await page.evaluate(
            "() => document.documentElement.scrollWidth > document.documentElement.clientWidth"
        )
        if overflow:
            issues.append({
                "persona": "low_vision",
                "wcag_ref": "1.4.10 Reflow",
                "priority_score": 75,
                "selector": "body",
                "description": "Horizontal scrolling detected, making zoomed reading difficult.",
                "suggested_fix": "body { max-width: 100%; overflow-x: hidden; }",
            })

        await browser.close()

    penalty = sum(max(5, i["priority_score"] // 6) for i in issues)
    overall_score = max(0, 100 - penalty)
    persona_summary = {
        "screen_reader": "needs_work" if any(i["persona"] == "screen_reader" for i in issues) else "pass",
        "keyboard_only": "needs_work" if any(i["persona"] == "keyboard_only" for i in issues) else "pass",
        "low_vision": "needs_work" if any(i["persona"] == "low_vision" for i in issues) else "pass",
    }
    return overall_score, persona_summary, issues