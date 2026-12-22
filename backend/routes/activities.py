from fastapi import APIRouter

from backend import config, db
from backend.models import ActivityChange, ActivityIn, ActivityOut, DoneIn
from backend.routes.common import RecordId
from backend.services import activities

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", response_model=ActivityOut, status_code=201)
def create_activity(body: ActivityIn):
    with db.writer().begin() as conn:
        return activities.create_activity(conn, body.model_dump(), config.now())


@router.put("/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: RecordId, body: ActivityChange):
    with db.writer().begin() as conn:
        return activities.update_activity(conn, activity_id, body.model_dump(), config.now())


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: RecordId):
    with db.writer().begin() as conn:
        activities.delete_activity(conn, activity_id)


@router.post("/{activity_id}/done", response_model=ActivityOut)
def set_done(activity_id: RecordId, body: DoneIn):
    with db.writer().begin() as conn:
        return activities.set_done(conn, activity_id, body.done, config.now())
