from fastapi import APIRouter

from backend import config, db
from backend.models import ActivityOut, DealDetail, DealImpact, DealIn, DealOut, MoveIn
from backend.routes.common import RecordId
from backend.services import deals, timeline

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("", response_model=list[DealOut])
def list_deals():
    with db.reader().begin() as conn:
        return deals.list_deals(conn)


@router.post("", response_model=DealDetail, status_code=201)
def create_deal(body: DealIn):
    with db.writer().begin() as conn:
        return deals.create_deal(conn, body.model_dump(), config.now())


@router.get("/{deal_id}", response_model=DealDetail)
def get_deal(deal_id: RecordId):
    with db.reader().begin() as conn:
        return deals.get_deal(conn, deal_id)


@router.put("/{deal_id}", response_model=DealDetail)
def update_deal(deal_id: RecordId, body: DealIn):
    with db.writer().begin() as conn:
        return deals.update_deal(conn, deal_id, body.model_dump(), config.now())


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: RecordId):
    with db.writer().begin() as conn:
        deals.delete_deal(conn, deal_id)


@router.post("/{deal_id}/move", response_model=DealDetail)
def move_deal(deal_id: RecordId, body: MoveIn):
    with db.writer().begin() as conn:
        return deals.move_deal(
            conn,
            deal_id,
            body.stage,
            config.now(),
            before_deal_id=body.before_deal_id,
            lost_reason=body.lost_reason,
        )


@router.get("/{deal_id}/delete-impact", response_model=DealImpact)
def delete_impact(deal_id: RecordId):
    with db.reader().begin() as conn:
        return deals.delete_impact(conn, deal_id)


@router.get("/{deal_id}/timeline", response_model=list[ActivityOut])
def get_timeline(deal_id: RecordId):
    with db.reader().begin() as conn:
        return timeline.of_deal(conn, deal_id)
