"""English to 14 Indian languages with IndicTrans2, on the processor.

POST /translate {"language": "as", "texts": ["Hello. How are you?"]} gives {"texts": ["..."]}, one for each text.
Text that is not English comes back unchanged. Only the backend calls this: there is no login, so never publish the port.
"""

import json
import logging
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from bhashantar import MAX_SENTENCE_CHARS, InputTooLarge, Translator

LANGUAGES = {
    "as": "asm_Beng", "bn": "ben_Beng", "gu": "guj_Gujr", "hi": "hin_Deva", "kn": "kan_Knda", "ml": "mal_Mlym", "mr": "mar_Deva",
    "ne": "npi_Deva", "or": "ory_Orya", "pa": "pan_Guru", "sa": "san_Deva", "ta": "tam_Taml", "te": "tel_Telu", "ur": "urd_Arab",
}
MAX_BODY = 200_000
BATCH = 64

# A full stop after these does not end a sentence, nor does one after a single capital letter.
SHORT_FORMS = re.compile(r"(?:\b(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|No|Rs|vs|etc|e\.g|i\.e|Fig|Vol|Inc|Ltd|Co)|\b[A-Z])\.$")
SENTENCE_END = re.compile(r"[.!?]+[\"'”’)\]]*\s+(?=[\"'“‘(\[]*[A-Z0-9])")


def split_sentences(text: str) -> list[str]:
    sentences, start = [], 0
    for match in SENTENCE_END.finditer(text):
        if SHORT_FORMS.search(text[start : match.end()].rstrip()):
            continue
        sentences.append(text[start : match.end()].strip())
        start = match.end()
    sentences.append(text[start:].strip())
    return [piece for sentence in sentences if sentence for piece in shorten(sentence)]


def shorten(sentence: str) -> list[str]:
    """The model refuses very long sentences, so cut those between words."""
    pieces = []
    while len(sentence) > MAX_SENTENCE_CHARS:
        cut = sentence.rfind(" ", 0, MAX_SENTENCE_CHARS)
        cut = cut if cut > 0 else MAX_SENTENCE_CHARS
        pieces.append(sentence[:cut])
        sentence = sentence[cut:].strip()
    return [*pieces, sentence]


def is_english(text: str) -> bool:
    letters = [letter for letter in text if letter.isalpha()]
    return 2 * sum(letter.isascii() for letter in letters) > len(letters)


def translate_pieces(translator, pieces: list[str], target: str) -> list[str]:
    try:
        return translator.translate(pieces, tgt=target)
    except InputTooLarge:
        if len(pieces) > 1:
            middle = len(pieces) // 2
            return translate_pieces(translator, pieces[:middle], target) + translate_pieces(translator, pieces[middle:], target)
        words = pieces[0].split()
        if len(words) < 2:
            return pieces  # One endless word, such as an encoded file: leave it as it is.
        middle = len(words) // 2
        halves = [" ".join(words[:middle]), " ".join(words[middle:])]
        return [" ".join(translate_pieces(translator, halves, target))]


def translate(translator, texts: list[str], language: str) -> list[str]:
    split = [split_sentences(text) for text in texts]
    # The same sentence is translated only once.
    todo = list(dict.fromkeys(piece for pieces in split for piece in pieces if is_english(piece)))
    done = {}
    for i in range(0, len(todo), BATCH):
        batch = todo[i : i + BATCH]
        done.update(zip(batch, translate_pieces(translator, batch, LANGUAGES[language])))
    return [
        " ".join(done.get(piece, piece) for piece in pieces) if any(piece in done for piece in pieces) else text
        for text, pieces in zip(texts, split)
    ]


def handler_for(translator):
    class Handler(BaseHTTPRequestHandler):
        def answer(self, status: int, body: dict):
            data = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            self.answer(200, {"ok": True}) if self.path == "/health" else self.answer(404, {"error": "Not found"})

        def do_POST(self):
            if self.path != "/translate":
                return self.answer(404, {"error": "Not found"})
            try:
                length = int(self.headers.get("Content-Length", 0))
                if length > MAX_BODY:
                    return self.answer(413, {"error": "Too much text"})
                body = json.loads(self.rfile.read(length))
                texts, language = body["texts"], body["language"]
                if language not in LANGUAGES or not isinstance(texts, list) or not all(isinstance(text, str) for text in texts):
                    raise ValueError
            except (ValueError, KeyError, TypeError):
                return self.answer(400, {"error": "Expected texts and a supported language"})
            try:
                self.answer(200, {"texts": translate(translator, texts, language)})
            except Exception:
                logging.exception("Translation failed")
                self.answer(500, {"error": "Translation failed"})

        def log_message(self, *_):
            pass  # The backend logs what fails. Documents are private, so nothing about them is written here.

    return Handler


if __name__ == "__main__":
    model = Translator(os.environ.get("MODEL_DIR", "/model"), threads=int(os.environ.get("THREADS", "4")))
    model.translate(["Hello."])  # Loads the model now, so the first person does not wait for it.
    print("Translator ready on port 8000", flush=True)
    ThreadingHTTPServer(("0.0.0.0", 8000), handler_for(model)).serve_forever()
