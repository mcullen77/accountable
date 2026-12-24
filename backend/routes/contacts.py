from http import HTTPStatus

from fastapi import APIRouter

from backend.fields import Status
from backend.models import (
    ActivityOut,
    ContactDetail,
    ContactImpact,
    ContactIn,
    ContactOut,
)
from backend.routes.common import INVALID, MISSING, RecordId, reading, writing
from backend.services import contacts, timeline
from backend.services.common import Edit
from backend.services.contacts import ContactFilter

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut], responses=INVALID)
def list_contacts(status: Status | None = None):
    """Every contact, by name, or only those with one status."""
    with reading() as conn:
        return contacts.list_contacts(conn, ContactFilter(status=status))


@router.post("", response_model=ContactDetail, status_code=HTTPStatus.CREATED, responses=INVALID)
def create_contact(body: ContactIn):
    """Adds a contact."""
    with writing() as work:
        return contacts.create_contact(work, body.model_dump())


@router.get("/{contact_id}", response_model=ContactDetail, responses=MISSING)
def get_contact(contact_id: RecordId):
    """A contact with the deals where they are the main contact."""
    with reading() as conn:
        return contacts.get_contact(conn, contact_id)


@router.put("/{contact_id}", response_model=ContactDetail, responses=MISSING)
def update_contact(contact_id: RecordId, body: ContactIn):
    """Replaces every detail, so leaving one out clears it.

    Changing the organization removes them as main contact from their deals.
    """
    with writing() as work:
        return contacts.update_contact(work, Edit(contact_id, body.model_dump()))


@router.delete("/{contact_id}", status_code=HTTPStatus.NO_CONTENT, responses=MISSING)
def delete_contact(contact_id: RecordId):
    """Deletes their own activities too. Deals where they are the main contact are kept, with none."""
    with writing() as work:
        contacts.delete_contact(work.conn, contact_id)


@router.get("/{contact_id}/delete-impact", response_model=ContactImpact, responses=MISSING)
def delete_impact(contact_id: RecordId):
    """Counts what deleting it would change. Deletes nothing."""
    with reading() as conn:
        return contacts.delete_impact(conn, contact_id)


@router.get("/{contact_id}/timeline", response_model=list[ActivityOut], responses=MISSING)
def get_timeline(contact_id: RecordId):
    """Their own activities, and those of deals where they are the main contact, newest first."""
    with reading() as conn:
        return timeline.of_contact(conn, contact_id)
