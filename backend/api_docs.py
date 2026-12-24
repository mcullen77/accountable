"""The API's documentation page, where any request can also be tried. All its files are on this computer."""

from typing import Literal

from fastapi import APIRouter
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import FileResponse, HTMLResponse

from backend import config

# Under /api, so the page works at the app's own address as well as the backend's
DOCS_URL = "/api/docs"
OPENAPI_URL = "/api/openapi.json"
SWAGGER_FOLDER = config.ROOT / "node_modules" / "swagger-ui-dist"

# Only these, because the package's own page loads an example from the internet
SwaggerFile = Literal["swagger-ui-bundle.js", "swagger-ui.css", "favicon-32x32.png"]

DESCRIPTION = """
Everything Accountable's screens do goes through this API. Open a request and choose **Try it out** to send it.
**Requests change your real data**, just as the app does. `npm run seed` puts the sample data back.

- Dates are `YYYY-MM-DD`, times are ISO 8601 local time, and money is in cents.
- **404**: the record no longer exists. **409**: the request can't be done to it.
- **422**: something in the request is wrong, with a message for each field in `errors`.
"""

TAGS = [
    {"name": "organizations", "description": "The companies you do business with."},
    {"name": "contacts", "description": "The people you deal with. A lead is a contact with the lead status."},
    {"name": "deals", "description": "Possible sales, and moving them between stages."},
    {"name": "activities", "description": "Notes, calls and emails logged on a contact or a deal."},
    {"name": "views", "description": "Read-only figures that combine several kinds of record."},
]

router = APIRouter(prefix=DOCS_URL, include_in_schema=False)


@router.get("")
def docs_page() -> HTMLResponse:
    return get_swagger_ui_html(
        openapi_url=OPENAPI_URL,
        title="Accountable API",
        swagger_js_url=f"{DOCS_URL}/swagger-ui-bundle.js",
        swagger_css_url=f"{DOCS_URL}/swagger-ui.css",
        swagger_favicon_url=f"{DOCS_URL}/favicon-32x32.png",
    )


@router.get("/{name}")
def swagger_file(name: SwaggerFile) -> FileResponse:
    return FileResponse(SWAGGER_FOLDER / name)
