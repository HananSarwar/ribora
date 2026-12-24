class ToolError(Exception):
    """A tool could not give a result. The message is shown to the user."""

    status_code = 502


class InvalidInput(ToolError):
    status_code = 422


class NotFound(ToolError):
    status_code = 404


class ToolUnavailable(ToolError):
    """The tool is down, busy or unreachable. Trying again later may work."""

    status_code = 503
