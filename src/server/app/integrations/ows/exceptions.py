from app.core.exceptions import ApplicationError


class OWSClientError(ApplicationError):
    def __init__(
        self,
        message: str,
        *,
        code: str = "ows_error",
        status_code: int = 502,
    ) -> None:
        super().__init__(
            message,
            code=code,
            status_code=status_code,
        )
