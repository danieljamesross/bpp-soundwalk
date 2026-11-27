"""Extract the map SVG from the original Cordova index.html and shrink it.

Usage: python3 optimise_svg.py <original-index.html> <out.svg>

Path coordinates are rounded to one decimal place (the viewBox is 574 units
wide, so 0.1 units is well under a device pixel on any phone). Ids and class
names are kept because the app's script hooks onto them.
"""
import re
import sys

NUM = re.compile(r"-?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?")


def fmt(match):
    v = round(float(match.group(0)), 1)
    if v == 0:
        return "0"
    s = ("%.1f" % v).rstrip("0").rstrip(".")
    if s.startswith("0."):
        s = s[1:]
    elif s.startswith("-0."):
        s = "-" + s[2:]
    return s


def shrink_attr(match):
    name, value = match.group(1), match.group(2)
    value = NUM.sub(fmt, value)
    value = re.sub(r"\s*,\s*", ",", value)
    value = re.sub(r"\s+", " ", value).strip()
    # A separator is redundant before a minus sign.
    value = re.sub(r"[ ,]-", "-", value)
    value = re.sub(r"([a-zA-Z]) ", r"\1", value)
    value = re.sub(r" ([a-zA-Z])", r"\1", value)
    return '%s="%s"' % (name, value)


def main(src, dest):
    html = open(src, encoding="utf-8").read()
    svg = html[html.index("<svg"):html.index("</svg>") + 6]
    svg = re.sub(r"<!--.*?-->", "", svg, flags=re.S)
    svg = re.sub(r'\b(d|points|transform|x|y|width|height|cx|cy|r|rx|ry|x1|y1|x2|y2)="([^"]*)"', shrink_attr, svg)
    svg = re.sub(r">\s+<", "><", svg)
    svg = re.sub(r"\s{2,}", " ", svg)
    svg = svg.replace('<svg version="1.1" id="Layer_1" viewBox', '<svg xmlns="http://www.w3.org/2000/svg" viewBox', 1)
    svg = svg.replace('<style type="text/css">', "<style>")
    open(dest, "w", encoding="utf-8").write(svg)
    print("%s: %d -> %d bytes" % (dest, len(html[html.index("<svg"):html.index("</svg>")]), len(svg)))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
