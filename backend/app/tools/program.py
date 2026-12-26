import subprocess
import threading

from app.tools.errors import ToolError, ToolUnavailable

TIMEOUT_SECONDS = 60
# One program at a time. A free server has about 512 MB, and a big alignment needs 140 MB.
_turn = threading.Lock()


def run(label: str, command: list[str], text: str = "") -> subprocess.CompletedProcess[str]:
    """Run a program installed on our server. `label` is its name in messages."""
    if not _turn.acquire(timeout=TIMEOUT_SECONDS):
        raise ToolUnavailable("Ribora is busy right now. Please try again in a minute.")
    try:
        return subprocess.run(
            command, input=text, capture_output=True, text=True, timeout=TIMEOUT_SECONDS, check=True
        )
    except FileNotFoundError as error:
        raise ToolUnavailable(f"{label} is not installed on the server.") from error
    except subprocess.TimeoutExpired as error:
        raise ToolUnavailable("This took too long. Try fewer or shorter sequences.") from error
    except subprocess.CalledProcessError as error:
        raise ToolError(f"{label} could not work with these sequences.") from error
    finally:
        _turn.release()


def to_fasta(sequences: list[str]) -> str:
    """Name the sequences 0, 1, 2... so that real names can never confuse a program."""
    return "".join(f">{number}\n{letters}\n" for number, letters in enumerate(sequences))
