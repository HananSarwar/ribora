"""Downloads Swiss-Prot and prepares it for BLAST: python -m app.blast_library

Does nothing if that has been done already. Needs about 500 MB of disk space.
"""

import gzip
import logging
import shutil
import subprocess
import tempfile
import zlib
from pathlib import Path

import httpx2

from app.config import get_settings
from app.tools.blast import DATABASE_NAME, RELEASE_FILE

logger = logging.getLogger(__name__)

URL = "https://rest.uniprot.org/uniprotkb/stream"
PARAMETERS = {"query": "reviewed:true", "format": "fasta", "compressed": "true"}
# The file is compressed already. Without this, UniProt compresses it once more on the way.
HEADERS = {"Accept-Encoding": "identity"}
ATTEMPTS = 3
CHUNK_BYTES = 1 << 20
# Swiss-Prot has more than 570,000 proteins. Far fewer means that something went wrong.
FEWEST_PROTEINS = 500_000


class IncompleteDownload(Exception):
    pass


def download(target: Path) -> str:
    """Save Swiss-Prot and return the name of its release."""
    with httpx2.stream("GET", URL, params=PARAMETERS, headers=HEADERS, timeout=60) as response:
        response.raise_for_status()
        with target.open("wb") as file:
            for number, chunk in enumerate(response.iter_bytes(CHUNK_BYTES), start=1):
                file.write(chunk)
                if number % 20 == 0:
                    logger.info("%s MB of about 140 MB", file.tell() >> 20)
        return response.headers["X-UniProt-Release"]


def count_proteins(source: Path) -> int:
    """Read the whole file, which also shows whether it is complete."""
    try:
        with gzip.open(source, "rb") as lines:
            count = sum(line.startswith(b">") for line in lines)
    except (EOFError, gzip.BadGzipFile, zlib.error) as error:
        raise IncompleteDownload("The file breaks off") from error
    if count < FEWEST_PROTEINS:
        raise IncompleteDownload(f"Only {count} proteins")
    return count


def build(source: Path, folder: Path) -> None:
    command = ["makeblastdb", "-dbtype", "prot", "-parse_seqids", "-title", "Swiss-Prot"]
    command += ["-in", "-", "-out", str(folder / DATABASE_NAME)]
    with gzip.open(source, "rb") as proteins:
        process = subprocess.Popen(command, stdin=subprocess.PIPE)
        shutil.copyfileobj(proteins, process.stdin)
        process.stdin.close()
    if process.wait() != 0:
        raise RuntimeError(f"makeblastdb stopped with code {process.returncode}")


def prepare(library: Path) -> None:
    with tempfile.TemporaryDirectory(dir=library) as folder:
        source = Path(folder) / "swissprot.fasta.gz"
        logger.info("Downloading Swiss-Prot. This happens once and takes some minutes")
        release = download(source)
        logger.info("Preparing %s proteins for BLAST", count_proteins(source))
        build(source, library)
    # BLAST starts to use the library when this file appears, so it comes last.
    (library / RELEASE_FILE).write_text(release)
    logger.info("The protein library is ready, release %s", release)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    library = Path(get_settings().blast_library)
    if (library / RELEASE_FILE).exists():
        logger.info("The protein library is already there")
        return
    for attempt in range(1, ATTEMPTS + 1):
        try:
            prepare(library)
            return
        except (httpx2.HTTPError, IncompleteDownload) as error:
            logger.warning("Attempt %s of %s failed: %r", attempt, ATTEMPTS, error)
    raise SystemExit("Could not download Swiss-Prot. Check the internet connection and try again.")


if __name__ == "__main__":
    main()
