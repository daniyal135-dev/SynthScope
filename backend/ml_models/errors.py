"""Errors shared by the ML services and the API views."""


class ModelUnavailableError(RuntimeError):
    """A model's weights are missing or failed to load. The API answers 503 instead of guessing."""


class InvalidMediaError(ValueError):
    """The uploaded file could not be decoded as the expected media type (API answers 400)."""
