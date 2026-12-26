from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True, slots=True)
class CompletionResult:
    provider: str
    model: str
    output: str | dict[str, Any]
    input_tokens: int
    output_tokens: int
    latency_ms: int


def estimate_tokens(text: str) -> int:
    words = text.split()
    return max(1, int(len(words) * 1.3)) if words else 1
