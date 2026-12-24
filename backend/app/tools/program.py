import subprocess

from app.tools.errors import ToolError, ToolUnavailable

TIMEOUT_SECONDS = 60


def run(label: str, command: list[str], text: str = "") -> subprocess.CompletedProcess[str]:
    """Run a program installed on our server. `label` is its name in messages."""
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


def to_fasta(sequences: list[str]) -> str:
    """Name the sequences 0, 1, 2... so that real names can never confuse a program."""
    return "".join(f">{number}\n{letters}\n" for number, letters in enumerate(sequences))
