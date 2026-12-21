
import re


def extract_numbers(text):
    """Extract complete numerical values, excluding IDs such as B17."""

    pattern = (
        r"(?<![A-Za-z0-9])"
        r"[-+]?\d+(?:,\d{3})*(?:\.\d+)?"
        r"(?![A-Za-z0-9])"
    )

    numbers = re.findall(pattern, text)

    return {
        number.replace(",", "")
        for number in numbers
    }


def validate_answer(answer, evidence):
    """Check numerical claims against retrieved evidence."""

    evidence_text = " ".join(
        item["text"] for item in evidence
    )

    answer_numbers = extract_numbers(answer)
    evidence_numbers = extract_numbers(evidence_text)

    if not answer_numbers:
        return {
            "status": "not_applicable",
            "checked_numbers": [],
            "unsupported_numbers": [],
            "message": "No numerical claims found."
        }

    unsupported = sorted(
        answer_numbers - evidence_numbers,
        key=float
    )

    if unsupported:
        return {
            "status": "warning",
            "checked_numbers": sorted(answer_numbers, key=float),
            "unsupported_numbers": unsupported,
            "message": "Some numerical claims were not found in the evidence."
        }

    return {
        "status": "passed",
        "checked_numbers": sorted(answer_numbers, key=float),
        "unsupported_numbers": [],
        "message": "All numerical claims were found in the evidence."
    }
