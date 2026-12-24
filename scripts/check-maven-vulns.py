"""Checks backend runtime libraries against the OSV vulnerability database.

Usage: python scripts/check-maven-vulns.py <file from `mvn dependency:list -DoutputFile=...`>
Exits 1 if any library has a HIGH or CRITICAL advisory.
"""
import datetime
import json
import sys
import urllib.request

OSV = "https://api.osv.dev/v1"

# Advisories checked by hand and shown not to affect TazaTokri. Each needs a reason, a test that proves
# it, and a date after which the scan blocks again so someone looks at it once more.
ACCEPTED = {
    "GHSA-j78m-9g88-c867": (
        "2027-03-31",
        "JJWT JWE decompression. No fixed version yet. We only accept HMAC-signed tokens and have no key "
        "to decrypt a JWE, so one is refused before unpacking (JweDecompressionTests).",
    ),
}


def get(url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data, {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


deps = []
for line in open(sys.argv[1], encoding="utf8"):
    parts = line.strip().split(" ")[0].split(":")
    if len(parts) >= 5:  # group:artifact:type[:classifier]:version:scope
        deps.append((parts[0] + ":" + parts[1], parts[-2]))
if not deps:
    sys.exit("No dependencies found in " + sys.argv[1])

results = get(OSV + "/querybatch", {"queries": [
    {"package": {"ecosystem": "Maven", "name": n}, "version": v} for n, v in deps]})["results"]

blocking = 0
for (name, version), res in zip(deps, results):
    for ref in res.get("vulns", []):
        vuln = get(OSV + "/vulns/" + ref["id"])
        severity = (vuln.get("database_specific") or {}).get("severity") or "UNKNOWN"
        fixed = sorted({e["fixed"] for a in vuln.get("affected", []) if a["package"]["name"] == name
                        for r in a.get("ranges", []) for e in r["events"] if "fixed" in e})
        print(f"{severity:9} {name} {version}: {vuln['id']} {vuln.get('summary', '')}"
              f" (fixed in: {', '.join(fixed) or 'none'})")
        accepted = ACCEPTED.get(vuln["id"])
        if accepted and datetime.date.today() <= datetime.date.fromisoformat(accepted[0]):
            print(f"          accepted until {accepted[0]}: {accepted[1]}")
        elif severity in ("HIGH", "CRITICAL"):
            blocking += 1

print(f"Checked {len(deps)} libraries, {blocking} high/critical finding(s).")
sys.exit(1 if blocking else 0)
