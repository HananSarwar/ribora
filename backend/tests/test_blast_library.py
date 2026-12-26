import gzip

import httpx2
import pytest

from app import blast_library
from app.config import get_settings
from app.tools import blast
from tests.conftest import COW, HUMAN

FASTA = f">sp|P01308|INS_HUMAN Insulin OS=Homo sapiens\n{HUMAN}\n>sp|P01317|INS_BOVIN Insulin OS=Bos taurus\n{COW}\n"
FILE = gzip.compress(FASTA.encode())


@pytest.fixture
def downloads(monkeypatch, tmp_path):
    """The answers of UniProt, one after the other."""
    answers = []

    def stream(method, url, params, headers, timeout):
        client = httpx2.Client(transport=httpx2.MockTransport(lambda request: answers.pop(0)))
        return client.stream(method, url, params=params, headers=headers)

    monkeypatch.setattr(blast_library.httpx2, "stream", stream)
    monkeypatch.setattr(blast_library, "FEWEST_PROTEINS", 2)
    monkeypatch.setattr(get_settings(), "blast_library", str(tmp_path))
    return answers


def answer(content, status=200):
    headers = {"X-UniProt-Release": "2026_04"}
    return httpx2.Response(status, stream=httpx2.ByteStream(content), headers=headers)


def test_problems_are_tried_again(downloads):
    downloads += [answer(b"", 503), answer(FILE[:-20]), answer(FILE)]
    blast_library.main()
    assert blast.release() == "2026_04"
    assert blast.search("protein", COW)[0]["accession"] == "P01317"
    # The second time there is nothing to do. A download would fail here.
    blast_library.main()


def test_a_file_that_was_compressed_twice(downloads):
    response = answer(gzip.compress(FILE))
    response.headers["Content-Encoding"] = "gzip"
    downloads.append(response)
    blast_library.main()
    assert blast.search("protein", COW)[0]["accession"] == "P01317"


def test_it_gives_up_without_a_usable_file(downloads, tmp_path):
    one_protein = gzip.compress(FASTA[: FASTA.index("\n>") + 1].encode())
    downloads += [answer(b"<html>"), answer(one_protein), answer(FILE[:50])]
    with pytest.raises(SystemExit):
        blast_library.main()
    assert list(tmp_path.iterdir()) == []
