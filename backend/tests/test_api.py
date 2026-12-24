import re

import pytest

ORGANIZATION = {"name": "Acme", "website": "acme.example", "industry": "Retail", "notes": "Hello"}
CONTACT = {"name": "Sam Patel", "email": "sam@acme.example", "status": "qualified"}
DEAL = {"name": "Big deal", "organization_id": 1, "value_cents": 480_000_00, "close_date": "2027-01-21"}
ACTIVITY = {"kind": "call", "description": "Spoke", "contact_id": 1}


def errors(response):
    assert response.status_code == 422, response.text
    return response.json()["errors"]


@pytest.mark.parametrize("host,status", [("127.0.0.1:8000", 200), ("localhost:5173", 200), ("evil.example", 400)])
def test_only_this_computers_host_names_are_answered(client, host, status):
    assert client.get("/api/contacts", headers={"Host": host}).status_code == status


@pytest.mark.parametrize("path", ["/docs", "/redoc"])
def test_S6_no_pages_that_load_scripts_from_the_internet(client, path):
    assert client.get(path).status_code == 404


def test_the_api_docs_use_only_files_on_this_computer(client):
    page = client.get("/api/docs")
    assert page.status_code == 200
    files = re.findall(r'(?:src|href)="([^"]+)"', page.text)
    assert len(files) == 3 and all(client.get(file).status_code == 200 for file in files)
    assert "http://" not in page.text and "https://" not in page.text


def test_the_api_docs_serve_nothing_else_from_the_package(client):
    assert client.get("/api/docs/index.html").status_code == 422


def test_every_request_is_described_in_the_api_docs(client):
    paths = client.get("/api/openapi.json").json()["paths"]
    requests = {f"{method} {path}": request for path, methods in paths.items() for method, request in methods.items()}
    assert "post /api/deals/{deal_id}/move" in requests
    assert [name for name, request in requests.items() if not request.get("description")] == []


def test_S2_meta(client):
    meta = client.get("/api/meta").json()
    assert meta["today"] == "2026-12-22"
    assert [stage["probability"] for stage in meta["stages"]] == [10, 20, 40, 70, 100, 0]
    assert meta["counts"] == {
        "overdue_follow_ups": 8, "late_deals": 5, "deals": 60, "organizations": 25, "contacts": 80
    }  # fmt: skip


@pytest.mark.parametrize(
    "path,body", [("organizations", ORGANIZATION), ("contacts", CONTACT | {"organization_id": 1}), ("deals", DEAL)]
)
def test_R1_create_read_update_delete(client, path, body):
    before = len(client.get(f"/api/{path}").json())
    created = client.post(f"/api/{path}", json=body)
    assert created.status_code == 201
    url = f"/api/{path}/{created.json()['id']}"
    assert client.get(url).json() == created.json()
    assert len(client.get(f"/api/{path}").json()) == before + 1
    assert client.put(url, json=body | {"name": "Renamed"}).json()["name"] == "Renamed"
    assert client.get(url).json()["name"] == "Renamed"
    assert client.get(f"{url}/delete-impact").status_code == 200
    assert client.get(f"{url}/timeline").json() == []
    assert client.delete(url).status_code == 204
    assert client.get(url).status_code == 404


def test_R5_records_include_what_they_are_linked_to(client):
    organization = client.get("/api/organizations/1").json()
    assert organization["contacts"] and len(organization["deals"]) == organization["deal_count"]
    assert {contact["organization_id"] for contact in organization["contacts"]} == {1}
    contact = client.get(f"/api/contacts/{organization['deals'][0]['main_contact_id']}").json()
    assert contact["organization_name"] == organization["name"]
    assert {deal["main_contact_id"] for deal in contact["deals"]} == {contact["id"]}


def test_R4_filter_contacts_by_status(client):
    everyone = client.get("/api/contacts").json()
    for status in ("lead", "qualified", "customer"):
        found = client.get("/api/contacts", params={"status": status}).json()
        assert found == [contact for contact in everyone if contact["status"] == status] and found
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


def test_R3_search(client):
    found = client.get("/api/search", params={"q": "harbour"}).json()
    assert [hit["name"] for hit in found["organizations"]] == ["Harbour & Finch"]


def test_P1_move(client):
    board = {column["stage"]: column["deals"] for column in client.get("/api/pipeline").json()["columns"]}
    deal, target = board["new"][0], board["proposal"][1]
    moved = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "before_deal_id": target["id"]})
    assert (moved.json()["stage"], moved.json()["position"]) == ("proposal", 1)
    lost = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "lost", "lost_reason": " Price "})
    assert lost.json()["lost_reason"] == "Price"
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()[0]
    assert (entry["kind"], entry["from_stage"], entry["to_stage"]) == ("stage_change", "proposal", "lost")


def test_R6_a_time_the_computer_cannot_convert_is_not_a_server_error(client):
    # Windows can't convert times before 1970 to local time. Mac and Linux can
    response = client.post("/api/activities", json=ACTIVITY | {"occurred_at": "1960-01-01T10:00:00+00:00"})
    assert response.status_code == 201 or errors(response) == {"occurred_at": "Enter a valid date and time"}


def test_A1_A3_activities(client):
    created = client.post("/api/activities", json=ACTIVITY | {"follow_up_date": "2026-12-24"}).json()
    assert created["occurred_at"].startswith("2026-12-22T")
    url = f"/api/activities/{created['id']}"
    edited = client.put(url, json={"kind": "note", "description": "New", "occurred_at": "2026-12-01T09:30:45"}).json()
    assert (edited["occurred_at"], edited["contact_id"]) == ("2026-12-01T09:30:00", 1)
    assert client.post(f"{url}/done", json={"done": True}).status_code == 409
    assert client.delete(url).status_code == 204
    change = next(item for item in client.get("/api/deals/1/timeline").json() if item["kind"] == "stage_change")
    url = f"/api/activities/{change['id']}"
    assert client.put(url, json={"kind": "note", "description": "No"}).status_code == 409
    assert client.delete(url).status_code == 409


def test_B1_dashboard_and_pipeline(client):
    figures = client.get("/api/dashboard").json()
    assert len(figures["months"]) == 12 and len(figures["recent"]) == 15
    totals = client.get("/api/pipeline").json()["totals"]
    assert totals == {key: figures["open"][key] for key in ("count", "value_cents", "expected_cents")}


@pytest.mark.parametrize("path", ["organizations", "contacts", "deals"])
def test_R1_missing_records_are_404(client, path):
    body = {"organizations": ORGANIZATION, "contacts": CONTACT, "deals": DEAL}[path]
    url = f"/api/{path}/9999"
    answers = [client.get(url), client.put(url, json=body), client.delete(url)]
    answers += [client.get(f"{url}/timeline"), client.get(f"{url}/delete-impact")]
    assert {answer.status_code for answer in answers} == {404}
    assert answers[0].json()["detail"].startswith("That ")


def test_R1_other_missing_records_are_404(client):
    change = {"kind": "note", "description": "x"}
    assert client.post("/api/deals/9999/move", json={"stage": "won"}).status_code == 404
    assert client.put("/api/activities/9999", json=change).status_code == 404
    assert client.delete("/api/activities/9999").status_code == 404
    assert client.post("/api/activities/9999/done", json={"done": True}).status_code == 404
    assert client.get(f"/api/deals/{2**70}").status_code == 422


@pytest.mark.parametrize(
    "field,value,message",
    [
        ("email", "sam", "Enter a valid email, like sam@example.com"),
        ("email", "a b@example.com", "Enter a valid email, like sam@example.com"),
        ("name", "  ", "Enter a name"),
        ("name", "x" * 201, "Use 200 characters or fewer"),
        ("phone", "1" * 51, "Use 50 characters or fewer"),
        ("status", "vip", "Choose a status"),
        ("organization_id", 9999, "That organization no longer exists. Choose another"),
    ],
)
def test_R6_contact_messages(client, field, value, message):
    assert errors(client.post("/api/contacts", json=CONTACT | {field: value})) == {field: message}


@pytest.mark.parametrize(
    "field,value,message",
    [
        ("organization_id", None, "Choose an organization"),
        ("value_cents", None, "Enter a value"),
        ("value_cents", -100, "Enter a value of 0 or more"),
        ("value_cents", 1050, "Enter a whole number of dollars"),
        ("value_cents", 100_000_000_100, "Enter a value of $1 billion or less"),
        ("value_cents", 10.5, "Enter a value of 0 or more"),
        ("probability", 101, "Enter a probability from 0 to 100"),
        ("probability", -1, "Enter a probability from 0 to 100"),
        ("close_date", None, "Choose a close date"),
        ("close_date", "2026-02-30", "Enter a valid date"),
        ("close_date", "2026-12-21", "Choose today or later while the deal is open"),
        ("stage", "maybe", "Choose a stage"),
        ("main_contact_id", 80, "Choose a contact who belongs to this organization"),
    ],
)
def test_R6_R7_deal_messages(client, field, value, message):
    assert errors(client.post("/api/deals", json=DEAL | {field: value})) == {field: message}


def test_P14_a_won_deal_cannot_close_in_the_future(client):
    message = "Choose today or earlier for a deal that is won or lost"
    assert errors(client.post("/api/deals", json=DEAL | {"stage": "won"})) == {"close_date": message}


@pytest.mark.parametrize(
    "field,value,message",
    [
        ("occurred_at", "2026-12-23T00:00", "Choose now or earlier. For something still to do, add a follow-up date"),
        ("follow_up_date", "2026-12-21", "Choose today or later"),
    ],
)
def test_A9_activity_date_messages(client, field, value, message):
    assert errors(client.post("/api/activities", json=ACTIVITY | {field: value})) == {field: message}


def test_R6_a_message_for_every_field_at_once(client):
    assert set(errors(client.post("/api/deals", json={"stage": "new"}))) == {"name", "organization_id", "value_cents"}
    assert set(errors(client.post("/api/activities", json={"contact_id": 1}))) == {"kind", "description"}


def test_R7_a_contact_needs_no_organization(client):
    assert client.post("/api/contacts", json={"name": "Just a person"}).json()["organization_id"] is None


def test_R6_spaces_are_trimmed_and_empty_text_is_missing(client):
    made = client.post("/api/organizations", json={"name": "  Acme  ", "industry": "  ", "website": ""}).json()
    assert (made["name"], made["industry"], made["website"]) == ("Acme", None, None)


@pytest.mark.parametrize(
    "typed,stored",
    [
        ("acme.example", "https://acme.example"),
        ("acme.example:8080/a?b=c", "https://acme.example:8080/a?b=c"),
        ("http://www.acme.example", "http://www.acme.example"),
        ("HTTPS://Acme.Example", "HTTPS://Acme.Example"),
        ("bücher.example", "https://bücher.example"),
    ],
)
def test_L7_websites(client, typed, stored):
    assert client.post("/api/organizations", json={"name": "A", "website": typed}).json()["website"] == stored


@pytest.mark.parametrize(
    "website",
    ["javascript:alert(1)", " JavaScript:alert(1)", "javascript://acme.example/%0aalert(1)", "data:text/html,hi",
     "ftp://acme.example", "acme", "not a website", "https://", "https://acme.example/a b"],
)  # fmt: skip
def test_L7_unsafe_and_broken_websites_are_refused(client, website):
    response = client.post("/api/organizations", json={"name": "A", "website": website})
    assert errors(response) == {"website": "Enter a valid website, like example.com"}
