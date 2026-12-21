
from ai_module.rag.answer_validator import (
    extract_numbers,
    validate_answer
)


def test_extract_numbers():
    text = "Borehole B17 has coal thickness of 4.5 meters."

    result = extract_numbers(text)

    assert result == {"4.5"}
    print("PASS: Borehole ID excluded.")


def test_valid_answer():
    evidence = [
        {
            "text": "Borehole_ID: B17, Coal_Thickness_m: 4.5"
        }
    ]

    result = validate_answer(
        "Borehole B17 has coal thickness of 4.5 meters.",
        evidence
    )

    assert result["status"] == "passed"
    assert result["checked_numbers"] == ["4.5"]

    print("PASS: Supported measurement accepted.")


def test_unsupported_answer():
    evidence = [
        {
            "text": "Borehole_ID: B17, Coal_Thickness_m: 4.5"
        }
    ]

    result = validate_answer(
        "Borehole B17 has coal thickness of 7.5 meters.",
        evidence
    )

    assert result["status"] == "warning"
    assert result["unsupported_numbers"] == ["7.5"]

    print("PASS: Unsupported measurement detected.")


if __name__ == "__main__":
    test_extract_numbers()
    test_valid_answer()
    test_unsupported_answer()

    print("\nAll answer validator tests passed!")

