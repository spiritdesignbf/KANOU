from typing import Any, Sequence

class Credentials:
    @classmethod
    def from_service_account_file(
        cls,
        filename: str,
        *,
        scopes: Sequence[str] | None = ...,
        **kwargs: Any,
    ) -> Credentials: ...
