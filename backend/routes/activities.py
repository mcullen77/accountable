from http import HTTPStatus

from fastapi import APIRouter

from backend.models import ActivityChange, ActivityIn, ActivityOut, DoneIn
from backend.routes.common import INVALID, REFUSED, RecordId, writing
from backend.services import activities
from backend.services.common import Edit

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", response_model=ActivityOut, status_code=HTTPStatus.CREATED, responses=INVALID)
def create_activity(body: ActivityIn):
    """Logs an activity on either a contact or a deal. It happened now, if no time is given."""
    with writing() as work:
        return activities.create_activity(work, body.model_dump())


@router.put("/{activity_id}", response_model=ActivityOut, responses=REFUSED)
def update_activity(activity_id: RecordId, body: ActivityChange):
    """Changes a logged activity. Stage changes are refused."""
    with writing() as work:
        return activities.update_activity(work, Edit(activity_id, body.model_dump()))


@router.delete("/{activity_id}", status_code=HTTPStatus.NO_CONTENT, responses=REFUSED)
def delete_activity(activity_id: RecordId):
    """Deletes a logged activity. Stage changes are refused."""
    with writing() as work:
        activities.delete_activity(work.conn, activity_id)


@router.post("/{activity_id}/done", response_model=ActivityOut, responses=REFUSED)
def set_done(activity_id: RecordId, body: DoneIn):
    """Marks a follow-up done, or not done. An activity with no follow-up date is refused."""
    with writing() as work:
        return activities.set_done(work, Edit(activity_id, body.model_dump()))
