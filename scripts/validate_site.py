from html.parser import HTMLParser
from pathlib import Path
import subprocess
import tempfile
import sys

ROOT = Path(__file__).resolve().parents[1]
HTML_FILES = sorted(ROOT.glob("*.html"))

class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.current_script = None
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script":
            self.current_script = [] if not attrs.get("src") else None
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
for page in HTML_FILES:
    parser = SiteParser()
    parser.feed(page.read_text(encoding="utf-8"))
    for index, script in enumerate(parser.scripts):
        if not script.strip():
            continue
        with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8") as temp:
            temp.write(script)
            temp.flush()
            result = subprocess.run(["node", "--check", temp.name], capture_output=True, text=True)
            if result.returncode:
                errors.append(f"{page.name}: inline script {index + 1}:\n{result.stderr}")

    for raw in parser.links:
        value = raw.strip()
        if not value or value.startswith(("#", "http://", "https://", "mailto:", "tel:", "data:", "javascript:")):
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

print(f"Validated {len(HTML_FILES)} HTML pages: inline JavaScript syntax and local links passed.")
