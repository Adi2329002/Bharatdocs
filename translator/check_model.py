"""Translates real sentences with the running service: python check_model.py http://localhost:8000

Automatic checks cannot judge the wording, so the translations are printed for people to read.
"""

import json
import sys
import time
import unicodedata
import urllib.request

SCRIPTS = {
    "as": "BENGALI", "bn": "BENGALI", "gu": "GUJARATI", "hi": "DEVANAGARI", "kn": "KANNADA", "ml": "MALAYALAM", "mr": "DEVANAGARI",
    "ne": "DEVANAGARI", "or": "ORIYA", "pa": "GURMUKHI", "sa": "DEVANAGARI", "ta": "TAMIL", "te": "TELUGU", "ur": "ARABIC",
}
TEXTS = ["Hello, how are you?", "The library opens at nine in the morning. Please bring your books on 15/08/2026.", "Write to help@example.org."]

problems = []
for language, script in SCRIPTS.items():
    body = json.dumps({"language": language, "texts": TEXTS}).encode()
    started = time.time()
    with urllib.request.urlopen(urllib.request.Request(f"{sys.argv[1]}/translate", body), timeout=120) as response:
        answers = json.load(response)["texts"]
    print(f"\n{language} ({time.time() - started:.1f} s)", *answers, sep="\n  ")
    for text in answers[:2]:
        letters = [letter for letter in text if letter.isalpha()]
        if not letters or sum(unicodedata.name(letter, "").startswith(script) for letter in letters) < 0.8 * len(letters):
            problems.append(f"{language}: not in its own script: {text}")
    if "15/08/2026" not in answers[1] or "help@example.org" not in answers[2]:
        problems.append(f"{language}: the date or the email address was changed")
    if language == "as" and not set("ৰৱ") & set("".join(answers)):
        problems.append("as: Bengali letters where Assamese has its own")
print("\nProblems:" if problems else "\nAll checks passed", *problems, sep="\n")
sys.exit(bool(problems))
