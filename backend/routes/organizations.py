from fastapi import APIRouter

from backend import config, db
from backend.models import ActivityOut, OrganizationDetail, OrganizationImpact, OrganizationIn, OrganizationOut
from backend.routes.common import RecordId
from backend.services import organizations, timeline

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("", response_model=list[OrganizationOut])
def list_organizations():
    with db.reader().begin() as conn:
        return organizations.list_organizations(conn)


@router.post("", response_model=OrganizationDetail, status_code=201)
def create_organization(body: OrganizationIn):
    with db.writer().begin() as conn:
        return organizations.create_organization(conn, body.model_dump(), config.now())


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get_organization(organization_id: RecordId):
    with db.reader().begin() as conn:
        return organizations.get_organization(conn, organization_id)


@router.put("/{organization_id}", response_model=OrganizationDetail)
def update_organization(organization_id: RecordId, body: OrganizationIn):
    with db.writer().begin() as conn:
        return organizations.update_organization(conn, organization_id, body.model_dump(), config.now())


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: RecordId):
    with db.writer().begin() as conn:
        organizations.delete_organization(conn, organization_id)


@router.get("/{organization_id}/delete-impact", response_model=OrganizationImpact)
def delete_impact(organization_id: RecordId):
    with db.reader().begin() as conn:
        return organizations.delete_impact(conn, organization_id)


@router.get("/{organization_id}/timeline", response_model=list[ActivityOut])
def get_timeline(organization_id: RecordId):
    with db.reader().begin() as conn:
        return timeline.of_organization(conn, organization_id)
