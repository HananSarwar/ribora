import pytest

from tests.conftest import pasted

UNTOUCHED = {"title": None, "byline": None, "method": None, "results": None, "hidden": []}


@pytest.fixture
def report(compare):
    return f"{compare(pasted('a', 'MALWMRLLPL'), pasted('b', 'MALWMRLLPK'))}/report"


def test_changes_are_kept(api, report):
    assert api.get(report).json() == UNTOUCHED
    changes = UNTOUCHED | {"method": "In my own words.", "hidden": ["tree"]}
    assert api.put(report, json=changes).status_code == 204
    assert api.get(report).json() == changes
    # Back to the draft.
    assert api.put(report, json={}).status_code == 204
    assert api.get(report).json() == UNTOUCHED


@pytest.mark.parametrize(
    "changes", [{"method": "x" * 20_001}, {"method": "a\x00"}, {"hidden": ["everything"]}]
)
def test_wrong_changes(api, report, changes):
    assert api.put(report, json=changes).status_code == 422
