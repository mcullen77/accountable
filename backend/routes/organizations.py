from http import HTTPStatus

from fastapi import APIRouter

from backend.models import (
    ActivityOut,
    OrganizationDetail,
    OrganizationImpact,
    OrganizationIn,
    OrganizationOut,
)
from backend.routes.common import INVALID, MISSING, RecordId, reading, writing
from backend.services import organizations, timeline
from backend.services.common import Edit

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("", response_model=list[OrganizationOut])
def list_organizations():
    """Every organization, by name."""
    with reading() as conn:
        return organizations.list_organizations(conn)


@router.post("", response_model=OrganizationDetail, status_code=HTTPStatus.CREATED, responses=INVALID)
def create_organization(body: OrganizationIn):
    """Adds an organization."""
    with writing() as work:
        return organizations.create_organization(work, body.model_dump())


@router.get("/{organization_id}", response_model=OrganizationDetail, responses=MISSING)
def get_organization(organization_id: RecordId):
    """An organization with its contacts and deals."""
    with reading() as conn:
        return organizations.get_organization(conn, organization_id)


@router.put("/{organization_id}", response_model=OrganizationDetail, responses=MISSING)
def update_organization(organization_id: RecordId, body: OrganizationIn):
    """Replaces every detail, so leaving one out clears it."""
    with writing() as work:
        return organizations.update_organization(work, Edit(organization_id, body.model_dump()))


@router.delete("/{organization_id}", status_code=HTTPStatus.NO_CONTENT, responses=MISSING)
def delete_organization(organization_id: RecordId):
    """Its contacts and deals are kept without an organization, and those deals lose their main contact."""
    with writing() as work:
        organizations.delete_organization(work.conn, organization_id)


@router.get("/{organization_id}/delete-impact", response_model=OrganizationImpact, responses=MISSING)
def delete_impact(organization_id: RecordId):
    """Counts what deleting it would change. Deletes nothing."""
    with reading() as conn:
        return organizations.delete_impact(conn, organization_id)


@router.get("/{organization_id}/timeline", response_model=list[ActivityOut], responses=MISSING)
def get_timeline(organization_id: RecordId):
    """Everything logged on its contacts and deals, newest first."""
    with reading() as conn:
        return timeline.of_organization(conn, organization_id)
