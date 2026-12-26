"""Stands in for the Gemini API, to try Ribora without a key.

It understands almost nothing: a question with a sequence gets a search, and every other
question gets the same comparison. See README.md.
"""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 9000
SPECIES = [
    # Name, scientific name, gene symbol, chosen
    ("Human", "Homo sapiens", "INS", True),
    ("Chimpanzee", "Pan troglodytes", "INS", True),
    ("Pig", "Sus scrofa", "INS", True),
    ("Cow", "Bos taurus", "INS", True),
    ("Mouse", "Mus musculus", "Ins2", True),
    ("Guinea pig", "Cavia porcellus", "INS", False),
]
COMPARISON = {
    "answer": "compare",
    "title": "Practice: insulin in mammals",
    "message": "This is the practice AI. It gives this insulin plan for every question without a sequence.",
    "proteins": [
        {
            "protein": "Insulin",
            "gene": gene,
            "species": species,
            "scientific_name": scientific_name,
            "chosen": chosen,
        }
        for species, scientific_name, gene, chosen in SPECIES
    ],
    "aligner": "clustalo",
    "draw_tree": True,
}
SEARCH = COMPARISON | {
    "answer": "search",
    "title": "Practice: unknown sequence",
    "message": "This is the practice AI. It searches for every sequence it gets.",
    "proteins": [],
}


class PracticeAi(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        question = request["contents"][0]["parts"][0]["text"]
        plan = SEARCH if "[SEQUENCE of" in question else COMPARISON
        answer = {
            "candidates": [
                {
                    "content": {"role": "model", "parts": [{"text": json.dumps(plan)}]},
                    "finishReason": "STOP",
                }
            ],
            "usageMetadata": {"promptTokenCount": 0, "candidatesTokenCount": 0},
        }
        body = json.dumps(answer).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ThreadingHTTPServer(("", PORT), PracticeAi).serve_forever()
