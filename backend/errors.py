"""Errors that services raise. main.py turns them into responses."""


class NotFound(Exception):
    """The record doesn't exist, such as one deleted in another tab."""


class Conflict(Exception):
    """The request can't be done to this record."""


class FieldError(Exception):
    """A value is wrong in a way that needs the database to see."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message
