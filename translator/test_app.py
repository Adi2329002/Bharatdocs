"""Runs without the model: python -m unittest"""

import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

from bhashantar import InputTooLarge

import app


class FakeTranslator:
    """Puts each sentence in angle brackets, and refuses more than 5 words as the real one refuses long sentences."""

    def __init__(self):
        self.seen = []

    def translate(self, texts, tgt):
        if any(len(text.split()) > 5 for text in texts):
            raise InputTooLarge("too long")
        self.seen += texts
        return [f"<{text}>" for text in texts]


class TranslateTest(unittest.TestCase):
    def test_splits_sentences_but_not_short_forms(self):
        self.assertEqual(
            app.split_sentences('Dr. Rao met A. Sen. "Good." He paid Rs. 500 at 3.30 today! Why? ok'),
            ["Dr. Rao met A. Sen.", '"Good."', "He paid Rs. 500 at 3.30 today!", "Why? ok"],
        )

    def test_leaves_other_languages_alone_and_repeats_nothing(self):
        fake = FakeTranslator()
        texts = ["Hello. Then नमस्ते दुनिया", "Hello.", "", " १२३ ", "नमस्ते  A"]
        self.assertEqual(app.translate(fake, texts, "hi"), ["<Hello.> Then नमस्ते दुनिया", "<Hello.>", "", " १२३ ", "नमस्ते  A"])
        self.assertEqual(fake.seen.count("Hello."), 1)

    def test_cuts_sentences_the_model_refuses(self):
        self.assertEqual(app.translate(FakeTranslator(), ["one two three four five six seven"], "ta"), ["<one two three> <four five six seven>"])
        self.assertTrue(all(len(piece) <= app.MAX_SENTENCE_CHARS for piece in app.split_sentences("word " * 900)))
        self.assertEqual("".join(app.split_sentences("x" * 2500)), "x" * 2500)

    def test_http(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), app.handler_for(FakeTranslator()))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

        def post(body):
            request = urllib.request.Request(f"http://127.0.0.1:{server.server_port}/translate", json.dumps(body).encode())
            try:
                with urllib.request.urlopen(request) as response:
                    return response.status, json.load(response)
            except urllib.error.HTTPError as error:
                error.close()
                return error.code, None

        self.assertEqual(post({"texts": ["Hi"], "language": "as"}), (200, {"texts": ["<Hi>"]}))
        self.assertEqual(post({"texts": ["Hi"], "language": "si"})[0], 400)
        self.assertEqual(post({"texts": "Hi", "language": "as"})[0], 400)
        self.assertEqual(post([])[0], 400)


if __name__ == "__main__":
    unittest.main()
