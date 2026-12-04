import asyncio
import shutil
from pathlib import Path  # used for timeout labels


class ToolMissingError(RuntimeError):
    pass


def require_binary(name: str) -> str:
    path = shutil.which(name)
    if not path:
        raise ToolMissingError(
            f"Required tool '{name}' is not installed on the server"
        )
    return path


async def run_cmd(
    args: list[str],
    *,
    timeout: float = 120,
    cwd: Path | None = None,
) -> tuple[int, str, str]:
    proc = await asyncio.create_subprocess_exec(
        *args,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        cwd=str(cwd) if cwd else None,
    )
    try:
        stdout_b, stderr_b = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        await proc.communicate()
        # Avoid echoing full argv (may include @secret-files paths)
        label = Path(args[0]).name if args else "command"
        raise RuntimeError(f"Command timed out: {label}") from None
    stdout = stdout_b.decode("utf-8", errors="replace")
    stderr = stderr_b.decode("utf-8", errors="replace")
    return proc.returncode or 0, stdout, stderr
