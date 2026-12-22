from fastapi import APIRouter

from backend import config, db
from backend.models import ActivityOut, ContactDetail, ContactImpact, ContactIn, ContactOut, Status
from backend.routes.common import RecordId
from backend.services import contacts, timeline

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut])
def list_contacts(status: Status | None = None):
    with db.reader().begin() as conn:
        return contacts.list_contacts(conn, status)


@router.post("", response_model=ContactDetail, status_code=201)
def create_contact(body: ContactIn):
    with db.writer().begin() as conn:
        return contacts.create_contact(conn, body.model_dump(), config.now())


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: RecordId):
    with db.reader().begin() as conn:
        return contacts.get_contact(conn, contact_id)


@router.put("/{contact_id}", response_model=ContactDetail)
def update_contact(contact_id: RecordId, body: ContactIn):
    with db.writer().begin() as conn:
        return contacts.update_contact(conn, contact_id, body.model_dump(), config.now())


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: RecordId):
    with db.writer().begin() as conn:
        contacts.delete_contact(conn, contact_id)


@router.get("/{contact_id}/delete-impact", response_model=ContactImpact)
def delete_impact(contact_id: RecordId):
    with db.reader().begin() as conn:
        return contacts.delete_impact(conn, contact_id)


@router.get("/{contact_id}/timeline", response_model=list[ActivityOut])
def get_timeline(contact_id: RecordId):
    with db.reader().begin() as conn:
        return timeline.of_contact(conn, contact_id)
