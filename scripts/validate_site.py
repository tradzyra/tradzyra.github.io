from html.parser import HTMLParser
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HTML_FILES = sorted(ROOT.glob("*.html"))
JS_FILES = sorted(ROOT.rglob("*.js"))
FEATURE_KEYS = {
    "markets", "research", "ai_research", "learning",
    "watchlist", "paper_trading", "derivatives",
}

class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.current_script = None
        self.links = []
        self.features = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script":
            self.current_script = [] if not attrs.get("src") else None
        feature = attrs.get("data-feature")
        if feature:
            self.features.append(feature)
        for attr in ("href", "src"):
            value = attrs.get(attr)
            if value:
                self.links.append(value)

    def handle_data(self, data):
        if self.current_script is not None:
            self.current_script.append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.current_script is not None:
            self.scripts.append("".join(self.current_script))
            self.current_script = None

errors = []

def check_javascript(source, label):
    result = subprocess.run(
        ["node", "--check", "--input-type=module"],
        input=source,
        capture_output=True,
        text=True,
    )
    if result.returncode:
        errors.append(f"{label}:\n{result.stderr}")

for script_file in JS_FILES:
    check_javascript(script_file.read_text(encoding="utf-8"), str(script_file.relative_to(ROOT)))

for page in HTML_FILES:
    parser = SiteParser()
    parser.feed(page.read_text(encoding="utf-8"))

    for feature in parser.features:
        if feature not in FEATURE_KEYS:
            errors.append(f"{page.name}: unknown data-feature value {feature}")
    if parser.features and "platform-settings.js" not in parser.links:
        errors.append(f"{page.name}: data-feature controls require platform-settings.js")

    for index, script in enumerate(parser.scripts):
        if script.strip():
            check_javascript(script, f"{page.name}: inline script {index + 1}")

    for raw in parser.links:
        value = raw.strip()
        if not value or value.startswith(("#", "//", "http://", "https://", "mailto:", "tel:", "data:", "javascript:")):
            continue
        target = value.split("#", 1)[0].split("?", 1)[0]
        if not target:
            continue
        path = (ROOT / target.lstrip("/")).resolve()
        if not path.exists():
            errors.append(f"{page.name}: missing local target {value}")

if errors:
    print("\n\n".join(errors))
    sys.exit(1)

print(f"Validated {len(HTML_FILES)} HTML pages, {len(JS_FILES)} JavaScript files, inline scripts, local links and feature controls.")
