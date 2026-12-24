from http import HTTPStatus

from fastapi import APIRouter

from backend.models import ActivityOut, DealDetail, DealImpact, DealIn, DealOut, MoveIn
from backend.routes.common import INVALID, MISSING, RecordId, reading, writing
from backend.services import deals, timeline
from backend.services.common import Edit
from backend.services.deals import Move

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("", response_model=list[DealOut])
def list_deals():
    """Every deal, by close date."""
    with reading() as conn:
        return deals.list_deals(conn)


@router.post("", response_model=DealDetail, status_code=HTTPStatus.CREATED, responses=INVALID)
def create_deal(body: DealIn):
    """Adds a deal at the top of its stage. Leaving out the probability gives the stage's usual one."""
    with writing() as work:
        return deals.create_deal(work, body.model_dump())


@router.get("/{deal_id}", response_model=DealDetail, responses=MISSING)
def get_deal(deal_id: RecordId):
    """A deal, with the reason if it is lost."""
    with reading() as conn:
        return deals.get_deal(conn, deal_id)


@router.put("/{deal_id}", response_model=DealDetail, responses=MISSING)
def update_deal(deal_id: RecordId, body: DealIn):
    """Saves the edit form. A new stage goes through the same rules as a move, but a typed probability or date wins."""
    with writing() as work:
        return deals.update_deal(work, Edit(deal_id, body.model_dump()))


@router.delete("/{deal_id}", status_code=HTTPStatus.NO_CONTENT, responses=MISSING)
def delete_deal(deal_id: RecordId):
    """Deletes its activities and stage changes too."""
    with writing() as work:
        deals.delete_deal(work.conn, deal_id)


@router.post("/{deal_id}/move", response_model=DealDetail, responses=MISSING)
def move_deal(deal_id: RecordId, body: MoveIn):
    """Puts a deal above `before_deal_id`, or at the bottom of the stage if that is null."""
    with writing() as work:
        return deals.move_deal(work, Move(deal_id, body.stage, body.before_deal_id, lost_reason=body.lost_reason))


@router.get("/{deal_id}/delete-impact", response_model=DealImpact, responses=MISSING)
def delete_impact(deal_id: RecordId):
    """Counts what deleting it would change. Deletes nothing."""
    with reading() as conn:
        return deals.delete_impact(conn, deal_id)


@router.get("/{deal_id}/timeline", response_model=list[ActivityOut], responses=MISSING)
def get_timeline(deal_id: RecordId):
    """Its activities and stage changes, newest first."""
    with reading() as conn:
        return timeline.of_deal(conn, deal_id)
