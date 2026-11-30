from typing import Any


class ApplicationError(Exception):
    def __init__(
        self,
        message: str,
        *,
        status_code: int = 500,
        code: str = "application_error",
        details: Any = None,
    ) -> None:
        super().__init__(message)

        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details


class ResourceNotFoundError(ApplicationError):
    def __init__(
        self,
        message: str = "Recurso não encontrado.",
        *,
        details: Any = None,
    ) -> None:
        super().__init__(
            message,
            status_code=404,
            code="resource_not_found",
            details=details,
        )


class ExternalServiceError(ApplicationError):
    def __init__(
        self,
        message: str = "Erro ao acessar serviço externo.",
        *,
        details: Any = None,
    ) -> None:
        super().__init__(
            message,
            status_code=502,
            code="external_service_error",
            details=details,
        )
