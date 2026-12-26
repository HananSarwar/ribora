"""Stands in for the Claude API, to try Ribora without a key or costs.

It understands nothing: every question gets the same plan. See README.md.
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
PLAN = {
    "answer": "plan",
    "title": "Practice: insulin in mammals",
    "message": "This is the practice AI. It gives this insulin plan for every question.",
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


class PracticeAi(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        self.rfile.read(int(self.headers["Content-Length"]))
        message = {
            "id": "msg_practice",
            "type": "message",
            "role": "assistant",
            "model": "practice",
            "content": [{"type": "text", "text": json.dumps(PLAN)}],
            "stop_reason": "end_turn",
            "stop_sequence": None,
            "usage": {"input_tokens": 0, "output_tokens": 0},
        }
        body = json.dumps(message).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ThreadingHTTPServer(("", PORT), PracticeAi).serve_forever()
