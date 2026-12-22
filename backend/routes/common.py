from typing import Annotated

from fastapi import Path

from backend.models import MAX_ID

RecordId = Annotated[int, Path(ge=1, le=MAX_ID)]
