"""Syntax-check inline JavaScript blocks in index.html using Node.js."""
from html.parser import HTMLParser
from pathlib import Path
import subprocess
import tempfile


class InlineScriptParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script":
            attributes = dict(attrs)
            self.current = [] if "src" not in attributes else None

    def handle_data(self, data):
        if self.current is not None:
            self.current.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self.current is not None:
            self.scripts.append("".join(self.current))
            self.current = None


html = Path("index.html").read_text(encoding="utf-8")
parser = InlineScriptParser()
parser.feed(html)
if not parser.scripts:
    raise SystemExit("No inline scripts found")

for index, script in enumerate(parser.scripts, start=1):
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as handle:
        handle.write(script)
        filename = handle.name
    try:
        subprocess.run(["node", "--check", filename], check=True)
    finally:
        Path(filename).unlink(missing_ok=True)
    print(f"Inline script {index}: syntax OK")
